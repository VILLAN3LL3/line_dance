import { expect, test } from "@playwright/test";

import { statistics } from "../../src/__tests__/features/statistics/testData";
import { API_BASE } from "../helpers/api";

test.describe("Repertoire dashboard", () => {
  test("shows the statistics of the learned dances", async ({ page, request }) => {
    const suffix = Date.now();
    const create = async (name: string, data: Record<string, unknown>) => {
      const response = await request.post(`${API_BASE}/choreographies`, {
        data: { name: `${name} ${suffix}`, level: "Beginner", ...data },
      });
      expect(response.ok()).toBeTruthy();
      const id = (await response.json()).id as number;
      const status = await request.put(`${API_BASE}/choreographies/${id}/learning-status`, {
        data: { status: "learned" },
      });
      expect(status.ok()).toBeTruthy();
    };
    await create("Dashboard A", {
      creation_year: 1999,
      authors: [`Dashboard Author ${suffix}`],
      choreography_songs: [{ title: "Song", artist: "Artist", bpm: 118, genre: `Genre ${suffix}` }],
    });
    await create("Dashboard B", { creation_year: 1999, authors: [`Dashboard Author ${suffix}`] });

    // The dashboard is what the personal area opens with.
    await page.goto("/personal");
    await expect(page).toHaveURL(/\/personal\/dashboard$/);

    await expect(page.getByRole("searchbox", { name: "Search dances by name" })).toHaveCount(0);
    await expect(page.getByRole("region", { name: "By level" })).toBeVisible();
    await expect(page.locator(".personal-dashboard__panel")).toHaveCount(1);
    const choreographers = page.getByRole("region", { name: "By choreographer" });
    await expect(choreographers.getByText(`Dashboard Author ${suffix}`)).toBeVisible();
    await expect(choreographers.getByText(/2\s*\(\d+ %\)/).first()).toBeVisible();
    await expect(page.getByRole("region", { name: "By genre" })).toHaveCount(0);
    await expect(
      page.getByRole("region", { name: "By creation year" }).getByText("1999"),
    ).toBeVisible();
    await expect(page.getByRole("region", { name: "By tempo" })).toHaveCount(0);

    const tableToggle = page.getByText("Show as table");
    const icon = tableToggle.locator("svg");
    await expect(icon).toHaveClass(/lucide-chevron-down/);
    await expect(icon).toHaveCSS("transform", "none");
    await tableToggle.click();
    await expect(page.getByRole("table")).toBeVisible();
    await expect(icon).toHaveCSS("transform", "matrix(-1, 0, 0, -1, 0, 0)");
    await tableToggle.click();
    await expect(page.getByRole("table")).toBeHidden();
    await expect(icon).toHaveCSS("transform", "none");
  });

  test("keeps the desktop columns independently scrollable and stacks them on mobile", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1920, height: 800 });
    await page.route("**/api/statistics/repertoire", (route) =>
      route.fulfill({
        json: {
          ...statistics,
          years: Array.from({ length: 60 }, (_, index) => ({
            key: String(1960 + index),
            label: String(1960 + index),
            count: 1,
          })),
        },
      }),
    );
    await page.route("**/api/copperknob/status", (route) =>
      route.fulfill({ json: { enabled: true } }),
    );
    await page.route("**/api/copperknob/most-popular", (route) =>
      route.fulfill({
        json: {
          skipped: 0,
          data: Array.from({ length: 24 }, (_, index) => ({
            rank: index + 1,
            ref: `TEST${index}`,
            title: `Popular ${index + 1}`,
            url: `https://www.copperknob.co.uk/stepsheets/TEST${index}/dance`,
            matches: [],
          })),
        },
      }),
    );

    await page.goto("/personal/dashboard");
    const dashboard = page.getByRole("region", { name: "Repertoire statistics" });
    const popular = page.getByRole("region", { name: "CopperKnob popular dances" });
    await expect(page.getByRole("heading", { name: "Most popular on CopperKnob" })).toBeVisible();
    await expect(dashboard.getByRole("region", { name: "By level" })).toBeVisible();

    const dashboardBox = await dashboard.boundingBox();
    const popularBox = await popular.boundingBox();
    if (!dashboardBox || !popularBox) throw new Error("Dashboard columns are not visible");
    expect(Math.abs(dashboardBox.y - popularBox.y)).toBeLessThan(2);
    expect(dashboardBox.x + dashboardBox.width).toBeLessThan(popularBox.x);
    const level = dashboard.getByRole("region", { name: "By level" });
    const choreographers = dashboard.getByRole("region", { name: "By choreographer" });
    const years = dashboard.getByRole("region", { name: "By creation year" });
    const levelBox = await level.boundingBox();
    const choreographersBox = await choreographers.boundingBox();
    const yearsBox = await years.boundingBox();
    if (!levelBox || !choreographersBox || !yearsBox) {
      throw new Error("Dashboard statistics are not visible");
    }
    expect(levelBox.height).toBeLessThan(350);
    expect(choreographersBox.x).toBeCloseTo(levelBox.x, 0);
    expect(choreographersBox.y - levelBox.y - levelBox.height).toBeCloseTo(20, 0);
    expect(yearsBox.x).toBeGreaterThan(levelBox.x + levelBox.width);
    expect(yearsBox.y).toBeCloseTo(levelBox.y, 0);
    expect(choreographersBox.y).toBeLessThan(yearsBox.y + yearsBox.height);

    const dimensions = (element: HTMLElement) => ({
      height: element.clientHeight,
      contentHeight: element.scrollHeight,
    });
    const dashboardDimensions = await dashboard.evaluate(dimensions);
    const popularDimensions = await popular.evaluate(dimensions);
    expect(dashboardDimensions.contentHeight).toBeGreaterThan(dashboardDimensions.height);
    expect(popularDimensions.contentHeight).toBeGreaterThan(popularDimensions.height);
    await dashboard.focus();
    await page.keyboard.press("PageDown");
    await expect.poll(() => dashboard.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    expect(await popular.evaluate((element) => element.scrollTop)).toBe(0);
    await dashboard.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    const dashboardScroll = await dashboard.evaluate((element) => element.scrollTop);
    await popular.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
    });
    await expect.poll(() => popular.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    expect(await dashboard.evaluate((element) => element.scrollTop)).toBe(dashboardScroll);
    await expect(popular.getByText("Popular 13", { exact: true })).toBeVisible();

    await page.setViewportSize({ width: 390, height: 844 });
    const mobileDashboard = await dashboard.boundingBox();
    const mobilePopular = await popular.boundingBox();
    if (!mobileDashboard || !mobilePopular) throw new Error("Dashboard panels are not visible");
    expect(mobilePopular.y).toBeGreaterThanOrEqual(mobileDashboard.y + mobileDashboard.height);
    const mobileChoreographers = await choreographers.boundingBox();
    const mobileYears = await years.boundingBox();
    if (!mobileChoreographers || !mobileYears)
      throw new Error("Dashboard statistics are not visible");
    expect(mobileYears.y).toBeGreaterThanOrEqual(
      mobileChoreographers.y + mobileChoreographers.height,
    );
    expect(await page.locator(".router-content").evaluate((element) => element.scrollWidth)).toBe(
      await page.locator(".router-content").evaluate((element) => element.clientWidth),
    );
  });
});
