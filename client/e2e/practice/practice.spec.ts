import { expect, test } from "@playwright/test";

import { personalMenuLink } from "../helpers/personal";
import {
  API_BASE,
  createChoreographyViaApi,
  createLearnedChoreographyWithoutPractice,
} from "../helpers/api";

test.describe("Practice flash cards", () => {
  test("keeps the CopperKnob bookmark accessible on both sides", async ({ page, request }) => {
    const name = `Practice Source ${Date.now()}`;
    const url = "https://www.copperknob.co.uk/stepsheets/ABC123/example";
    const created = await request.post(`${API_BASE}/choreographies`, {
      data: { name, level: "Beginner", copperknob_source_url: url },
    });
    expect(created.ok()).toBeTruthy();
    const { id } = (await created.json()) as { id: number };
    const status = await request.put(`${API_BASE}/choreographies/${id}/learning-status`, {
      data: { status: "learned" },
    });
    expect(status.ok()).toBeTruthy();
    const log = await request.get(`${API_BASE}/practice-log`, { params: { q: name } });
    expect(log.ok()).toBeTruthy();
    const { data } = (await log.json()) as { data: { id: number }[] };
    for (const entry of data) {
      expect((await request.delete(`${API_BASE}/practice-log/${entry.id}`)).ok()).toBeTruthy();
    }

    await page
      .context()
      .route("https://www.copperknob.co.uk/**", (route) =>
        route.fulfill({ contentType: "text/html", body: "CopperKnob" }),
      );
    await page.goto("/personal/practice");
    const card = page.locator(".flip-card", { hasText: name });
    for (const side of ["front", "back"]) {
      const face = card.locator(`.flip-card-${side}`);
      const flag = face.getByRole("link", { name: "Data from CopperKnob" });
      await expect
        .poll(() =>
          flag.evaluate((element) => {
            const header = element.closest(".card-header")!.getBoundingClientRect();
            const card = element.closest(".choreography-card")!.getBoundingClientRect();
            const flag = element.getBoundingClientRect();
            return flag.top > header.bottom && flag.right > card.right;
          }),
        )
        .toBe(true);
      const [popup] = await Promise.all([
        page.waitForEvent("popup", { timeout: 10_000 }),
        flag.click({ timeout: 8_000 }),
      ]);
      await expect(popup).toHaveURL(url);
      await popup.close();
      await expect(card).toHaveAttribute("data-flipped", side === "front" ? "false" : "true");
      if (side === "front") {
        const flip = card.getByRole("button", { name: `Show back of ${name}` });
        await flip.focus();
        await flip.press("Enter");
      }
    }
  });

  test("logs Unsure as a two-day review without resetting the interval", async ({
    page,
    request,
  }) => {
    const name = `Unsure Practice ${Date.now()}`;
    await createLearnedChoreographyWithoutPractice(request, name);
    await page.goto("/personal/practice");

    const card = page.locator(".flip-card", { hasText: name });
    await card.locator(".flip-card-front .card-header-subtitle").click();
    const saved = page.waitForResponse(
      (response) =>
        response.url().endsWith("/practice-log") && response.request().method() === "POST",
    );
    await card.getByRole("button", { name: "Unsure", exact: true }).click();
    expect((await saved).request().postDataJSON()).toMatchObject({ confidence: "unsure" });
    await expect(card).toHaveCount(0);
    await personalMenuLink(page, "Practice log").click();
    const entry = page.locator(".practice-log-entry", { hasText: name });
    await expect(entry).toContainText("Unsure");
    await expect(entry).toContainText("repeat on the next two days");
  });

  test("edits and deletes a dance from its practice card", async ({ page, request }) => {
    const name = `Practice Actions ${Date.now()}`;
    await createLearnedChoreographyWithoutPractice(request, name);
    await page.goto("/personal/practice");

    const card = page.locator(".flip-card", { hasText: name });
    const [detail] = await Promise.all([
      page.waitForEvent("popup"),
      card.getByRole("link", { name: `View ${name}` }).click(),
    ]);
    await expect(detail.locator(".card-detail-video-layout")).toBeVisible();
    await expect(card).toHaveAttribute("data-flipped", "false");
    await detail.close();
    const [editor] = await Promise.all([
      page.waitForEvent("popup"),
      card.getByRole("link", { name: "Edit" }).click(),
    ]);
    await expect(editor.getByLabel(/Choreography Name/i)).toHaveValue(name);
    await expect(card).toHaveAttribute("data-flipped", "false");
    await editor.close();

    page.once("dialog", (dialog) => void dialog.accept());
    await card.getByRole("button", { name: "Delete choreography" }).click();
    await expect(card).toHaveCount(0);
  });

  test("flips a learned dance, logs a practice and finds it in the log", async ({
    page,
    request,
  }) => {
    const name = `Practice Dance ${Date.now()}`;
    await createLearnedChoreographyWithoutPractice(request, name);

    await page.goto("/personal/practice");

    const flipCard = page.locator(".flip-card", { hasText: name });
    await expect(flipCard.locator(".choreography-card").first()).toBeVisible();

    // A click on a plain spot of the card turns it; the edge only tilts it first.
    const front = flipCard.locator(".flip-card-front");
    await flipCard.locator(".flip-card-edge-right").hover();
    await front.locator(".card-header-subtitle").click();
    await expect(flipCard.getByText("Last practiced")).toBeVisible();
    await expect(flipCard.getByText("Not practiced yet")).toBeVisible();

    await flipCard.getByRole("button", { name: /Sure/ }).click();
    await expect(page.locator(".flip-card", { hasText: name })).toHaveCount(0);

    await page.getByRole("button", { name: /Show dances not due yet/ }).click();
    await expect(page.locator(".flip-card", { hasText: name })).toHaveCount(1);

    await personalMenuLink(page, "Practice log").click();
    await expect(page.locator(".practice-log-entry", { hasText: name })).toContainText("Sure");
  });
});

test.describe("Practice log paging", () => {
  test("loads more entries when the end of the list is scrolled into view", async ({
    page,
    request,
  }) => {
    const name = `Paged Dance ${Date.now()}`;
    const id = await createChoreographyViaApi(request, name);
    const entries = Array.from({ length: 60 }, (_, index) => {
      const day = String((index % 28) + 1).padStart(2, "0");
      const month = String(Math.floor(index / 28) + 1).padStart(2, "0");
      return request.post(`${API_BASE}/practice-log`, {
        data: { choreography_ids: [id], practiced_on: `2025-${month}-${day}` },
      });
    });
    await Promise.all(entries);

    await page.goto("/personal/log");
    await page.getByRole("searchbox", { name: "Search dances by name" }).fill(name);

    const rows = page.locator(".practice-log-entry");
    await expect(rows).toHaveCount(50);

    await page.getByRole("button", { name: "Load more" }).scrollIntoViewIfNeeded();
    await expect(rows).toHaveCount(60);
    await expect(page.getByRole("button", { name: "Load more" })).toHaveCount(0);
  });
});

test.describe("First practice", () => {
  test("marking a dance as learned records today as its first practice", async ({
    page,
    request,
  }) => {
    const name = `First Practice Dance ${Date.now()}`;
    const id = await createChoreographyViaApi(request, name);
    const status = await request.put(`${API_BASE}/choreographies/${id}/learning-status`, {
      data: { status: "learned" },
    });
    expect(status.ok()).toBeTruthy();

    await page.goto("/personal/log");
    await page.getByRole("searchbox", { name: "Search dances by name" }).fill(name);
    await expect(page.locator(".practice-log-entry", { hasText: name })).toHaveCount(1);

    await personalMenuLink(page, /^Practice(\s*\d+)?$/).click();
    await expect(page.getByText("Not due yet (1)")).toBeVisible();
  });
});
