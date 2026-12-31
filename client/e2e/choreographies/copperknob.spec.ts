import { expect, test, type Page } from "@playwright/test";

import {
  API_BASE,
  addSessionChoreographyViaApi,
  createDanceCourseViaApi,
  createDanceGroupViaApi,
  createSessionViaApi,
} from "../helpers/api";

async function primaryColor(page: Page) {
  return page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.color = "var(--color-primary)";
    document.body.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return color;
  });
}

test("suggests CopperKnob dances when a local text search has no matches", async ({
  page,
  context,
}) => {
  const dance = {
    ref: "FALLBACK",
    title: "Suggested dance",
    choreographer: "Example Dancer",
    count: "32",
    wall: "4",
    level: "Beginner",
    music: "Example Song - Example Artist",
    url: "https://www.copperknob.co.uk/stepsheets/FALLBACK/example",
  };
  await context.route("**/api/copperknob/status", (route) =>
    route.fulfill({ json: { enabled: true } }),
  );
  await context.route("**/api/copperknob/search?*", (route) => {
    const params = new URL(route.request().url()).searchParams;
    expect(params.get("q")).toBe("No matching choreography");
    expect(params.get("type")).toBe("title");
    expect(params.get("include_matches")).toBe("true");
    return route.fulfill({ json: { data: [{ ...dance, matches: [] }], skipped: 0 } });
  });
  await context.route("**/api/copperknob/stepsheets/FALLBACK", (route) =>
    route.fulfill({ json: { data: dance } }),
  );
  await page.goto("/");
  const search = page.getByPlaceholder("Search choreographies by name...");
  await search.fill("No matching choreography");
  await search.press("Enter");

  const card = page.locator(".popular__card", { hasText: dance.title });
  await expect(card).toBeVisible();
  await expect(page.getByText("No choreographies found. Start by adding one!")).toHaveCount(0);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const closeMenu = page.getByRole("button", { name: "Close menu" });
    if (await closeMenu.isVisible()) await closeMenu.click();
    const searchBar = await page.locator(".search-bar").boundingBox();
    const suggestions = await page
      .getByRole("region", { name: "Possible dances on CopperKnob" })
      .boundingBox();
    expect(searchBar).not.toBeNull();
    expect(suggestions).not.toBeNull();
    expect(Math.abs(searchBar!.x - suggestions!.x)).toBeLessThan(1);
    expect(
      Math.abs(searchBar!.x + searchBar!.width - suggestions!.x - suggestions!.width),
    ).toBeLessThan(1);
  }
  await expect(card.getByRole("link", { name: "View on CopperKnob" })).toHaveAttribute(
    "href",
    dance.url,
  );
  const newPage = page.waitForEvent("popup");
  await card.getByRole("link", { name: "Add to collection" }).click();
  await expect((await newPage).getByLabel("Choreography Name *")).toHaveValue(dance.title);
});

test("keeps the local empty message when CopperKnob finds no dances", async ({ page }) => {
  await page.route("**/api/copperknob/status", (route) =>
    route.fulfill({ json: { enabled: true } }),
  );
  await page.route("**/api/copperknob/search?*", (route) =>
    route.fulfill({ json: { data: [], skipped: 0 } }),
  );
  await page.goto("/");
  const search = page.getByPlaceholder("Search choreographies by name...");
  await search.fill("No matching choreography");
  await search.press("Enter");
  await expect(page.getByText("No dances found on CopperKnob.")).toBeVisible();
  await expect(page.getByText("No choreographies found. Start by adding one!")).toBeVisible();
});

test("imports a selected CopperKnob dance and preserves attribution", async ({ page }) => {
  const name = `CopperKnob E2E ${Date.now()}`;
  const url = "https://www.copperknob.co.uk/stepsheets/ABC123/example";
  await page.route("**/api/copperknob/status", (route) =>
    route.fulfill({ json: { enabled: true } }),
  );
  await page.route("**/api/copperknob/search?*", (route) =>
    route.fulfill({
      json: {
        skipped: 0,
        data: [
          {
            ref: "ABC123",
            title: name,
            choreographer: "Example Choreographer (USA) & Another Dancer (DK) - Juin 2022",
            count: "32",
            wall: "4",
            level: "Beginner Cha Cha",
            music: "Example Music - Example Artist : (iTunes)",
            url,
          },
        ],
      },
    }),
  );
  await page.goto("/choreographies/new");
  await page.getByLabel("Find a dance on CopperKnob").fill("Example");
  await page.getByRole("button", { name: "Search CopperKnob" }).click();
  const results = page.getByRole("list", { name: "CopperKnob search results" });
  await expect(results).toBeVisible();
  await expect(results.locator(".level-badge")).toHaveClass(/level-color-beginner-base/);
  await expect(results.locator(".level-badge")).toHaveCSS("background-color", "rgb(207, 227, 247)");
  await page.getByLabel("Find a dance on CopperKnob").press("Escape");
  await expect(results).not.toBeVisible();
  await page.getByLabel("Find a dance on CopperKnob").click();
  const result = results.getByRole("button", { name: new RegExp(name) });
  await page.getByLabel("Find a dance on CopperKnob").press("Tab");
  await expect(result).toBeFocused();
  await result.press("Escape");
  await expect(page.getByLabel("Find a dance on CopperKnob")).toBeFocused();
  await page.getByLabel("Find a dance on CopperKnob").click();
  await result.click();
  await expect(page.getByLabel("Choreography Name *")).toHaveValue(name);
  await expect(page.getByLabel("Official Level *")).toHaveValue("BEGINNER");
  await expect(page.getByLabel("Year Created")).toHaveValue("2022");
  const expectedColor = await primaryColor(page);
  await expect(page.locator(".copperknob-import__title a")).toHaveCSS("color", expectedColor);
  await page.getByText("Original CopperKnob metadata").click();
  await expect(page.getByText("Beginner Cha Cha", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Save Choreography" }).click();
  await expect(page).toHaveURL(/\?filters=/);
  const card = page.locator(".choreography-card", { hasText: name });
  await expect(card).toContainText(`${name} (2022)`);
  await expect(card).toContainText("Example Choreographer (USA)");
  await expect(card).toContainText("Another Dancer (DK)");
  const sourceFlag = card.getByRole("link", { name: "Data from CopperKnob" });
  await expect(sourceFlag).toHaveAttribute("href", url);
  await expect(sourceFlag).toHaveAttribute("title", "Data from CopperKnob");
  await expect(sourceFlag.locator("img")).toBeVisible();
  await expect
    .poll(() => sourceFlag.locator("img").evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(0);
  const flagColors = await sourceFlag.evaluate((flag: HTMLElement) => {
    const colors = () => ({
      background: getComputedStyle(flag).backgroundColor,
      fold: getComputedStyle(flag, "::after").borderTopColor,
    });
    const original = colors();
    flag.style.setProperty("--color-secondary", "#2177bc");
    const changed = colors();
    flag.style.removeProperty("--color-secondary");
    return { original, changed };
  });
  expect(flagColors.changed.background).not.toBe(flagColors.original.background);
  expect(flagColors.changed.fold).not.toBe(flagColors.original.fold);
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const position = await sourceFlag.evaluate((flag) => {
      const card = flag.closest(".choreography-card")!;
      const header = card.querySelector(".card-header")!;
      const flagRect = flag.getBoundingClientRect();
      const cardRect = card.getBoundingClientRect();
      const headerRect = header.getBoundingClientRect();
      return {
        belowHeader: flagRect.top > headerRect.bottom,
        overhang: flagRect.right - cardRect.right,
        right: flagRect.right,
        viewport: window.innerWidth,
      };
    });
    expect(position.belowHeader).toBe(true);
    expect(position.overhang).toBeGreaterThan(0);
    expect(position.right).toBeLessThanOrEqual(position.viewport);
  }
  await sourceFlag.focus();
  await expect(sourceFlag).toBeFocused();
  await expect(card.getByRole("link", { name: "Open step sheet in a new tab" })).toHaveCSS(
    "color",
    "rgb(31, 36, 48)",
  );
});

test("uses the theme link color in tables and course sessions", async ({ page, request }) => {
  const name = `Link color ${Date.now()}`;
  const url = "https://www.copperknob.co.uk/stepsheets/WJ7H2LC/papaoutai";
  const created = await request.post(`${API_BASE}/choreographies`, {
    data: { name, level: "Beginner", copperknob_source_url: url },
  });
  expect(created.ok()).toBeTruthy();
  const { id } = (await created.json()) as { id: number };
  const groupId = await createDanceGroupViaApi(request, name);
  const courseId = await createDanceCourseViaApi(request, groupId, "WS2099", "2099-01-01");
  const sessionId = await createSessionViaApi(request, courseId, "2099-01-01");
  await addSessionChoreographyViaApi(request, sessionId, id);

  await page.goto("/");
  const search = page.getByPlaceholder(/Search choreographies by name/i);
  await search.fill(name);
  await search.press("Enter");
  await page.getByRole("button", { name: "Table", exact: true }).click();
  const tableLink = page.locator(".choreography-row", { hasText: name }).getByRole("link", {
    name: "CopperKnob",
  });
  await expect(tableLink).toHaveAttribute("href", url);
  await expect(tableLink).toHaveCSS("color", await primaryColor(page));
  await page.evaluate(() =>
    document.documentElement.style.setProperty("--color-primary", "#227755"),
  );
  await expect(tableLink).toHaveCSS("color", "rgb(34, 119, 85)");

  await page.goto(`/admin/dance-groups/${groupId}/courses/${courseId}`);
  await page.getByRole("button", { name: "Manage", exact: true }).click();
  const sessionLink = page.getByRole("link", { name: "Source: CopperKnob" });
  await expect(sessionLink).toHaveAttribute("href", url);
  await expect(sessionLink).toHaveCSS("color", await primaryColor(page));
});

test("keeps the form usable without a CopperKnob key", async ({ page }) => {
  const name = `Manual E2E ${Date.now()}`;
  await page.goto("/choreographies/new");
  await expect(page.getByLabel("Find a dance on CopperKnob")).toHaveCount(0);
  await page.getByLabel("Choreography Name *").fill(name);
  await page.getByLabel("Official Level *").selectOption({ label: "BEGINNER" });
  await page.getByRole("button", { name: "Save Choreography" }).click();
  await expect(page).toHaveURL(/\?filters=/);
  await expect(page.locator(".choreography-card", { hasText: name })).toBeVisible();
});

test("opens a popular dance in a prefilled new tab", async ({ page, context }) => {
  const dance = {
    ref: "ABC123",
    title: "Popular dance",
    choreographer: "Example Dancer (USA) - April 2022",
    count: "32",
    wall: "4",
    level: "Beginner Cha Cha",
    music: "Example Song - Example Artist",
    url: "https://www.copperknob.co.uk/stepsheets/ABC123/example",
  };
  await context.route("**/api/copperknob/status", (route) =>
    route.fulfill({ json: { enabled: true } }),
  );
  await context.route("**/api/copperknob/most-popular", (route) =>
    route.fulfill({
      json: {
        data: [
          { ...dance, rank: 1, matches: [] },
          {
            ...dance,
            ref: "EXISTING",
            title: "Existing dance",
            rank: 2,
            matches: [{ id: 8, name: "A very long dance name" }],
          },
        ],
        skipped: 0,
      },
    }),
  );
  await context.route("**/api/copperknob/stepsheets/ABC123", (route) =>
    route.fulfill({ json: { data: dance } }),
  );
  await page.goto("/personal/dashboard");
  const card = page.locator(".popular__card", { hasText: dance.title });
  const softBackground = await page.locator(".popular__source").evaluate((element) => {
    return getComputedStyle(element).backgroundColor;
  });
  await expect(card).toHaveCSS("background-color", softBackground);
  await expect(card.locator(".level-badge")).toHaveClass(/level-color-beginner-base/);
  await expect(card.locator(".level-badge")).toHaveCSS("background-color", "rgb(207, 227, 247)");
  await expect(card.getByRole("link", { name: "Add to collection" })).toHaveCSS(
    "background-image",
    /linear-gradient/,
  );
  await expect(card.getByRole("link", { name: "Add to collection" })).toHaveCSS(
    "color",
    "rgb(255, 255, 255)",
  );
  await expect(page.locator(".sidebar-title-link")).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(card.getByRole("link", { name: "View on CopperKnob" })).toHaveAttribute(
    "href",
    dance.url,
  );
  const primaryColor = await card.locator(".popular__rank").evaluate((element) => {
    return getComputedStyle(element).color;
  });
  await expect(card.getByRole("link", { name: "View on CopperKnob" })).toHaveCSS(
    "color",
    primaryColor,
  );
  await expect(card.getByRole("link", { name: "View on CopperKnob" }).locator("svg")).toHaveClass(
    /lucide-footprints/,
  );
  const existing = page.locator(".popular__card", { hasText: "Existing dance" });
  await expect(existing).toHaveCSS("background-color", "rgb(255, 255, 255)");
  const internalLink = existing.getByRole("link", {
    name: "View dance: A very long dance name (ID 8)",
  });
  await expect(internalLink).toHaveText("View dance");
  await expect(internalLink.locator("svg")).toHaveClass(/lucide-eye/);
  const popupPromise = page.waitForEvent("popup");
  await card.getByRole("link", { name: "Add to collection" }).click();
  const popup = await popupPromise;
  await expect(popup.getByLabel("Choreography Name *")).toHaveValue(dance.title);
  await expect(popup.getByLabel("Official Level *")).toHaveValue("BEGINNER");
  await expect(popup.getByLabel("Year Created")).toHaveValue("2022");
  await expect(popup.getByText("Original CopperKnob metadata")).toBeVisible();
});
