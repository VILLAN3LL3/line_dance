import { expect, test } from "@playwright/test";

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
  await page.getByText("Original CopperKnob metadata").click();
  await expect(page.getByText("Beginner Cha Cha", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Save Choreography" }).click();
  await expect(page).toHaveURL(/\?filters=/);
  const card = page.locator(".choreography-card", { hasText: name });
  await expect(card).toContainText(`${name} (2022)`);
  await expect(card).toContainText("Example Choreographer (USA)");
  await expect(card).toContainText("Another Dancer (DK)");
  await expect(card.getByRole("link", { name: "CopperKnob", exact: true })).toHaveAttribute(
    "href",
    url,
  );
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
