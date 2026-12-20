import { expect, test } from "@playwright/test";

test.describe("Navigation", () => {
  test("loads app shell and navigates between major sections", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("heading", { name: /Line Dance/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Line Dance Home/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Choreography Search" })).toBeVisible();

    await page.getByRole("link", { name: /Dance Groups/i }).click();
    await expect(page).toHaveURL(/\/admin\/dance-groups$/);
    await expect(page.getByRole("heading", { name: /Dance Group Administration/i })).toBeVisible();

    await page.getByRole("link", { name: /Trainers/i }).click();
    await expect(page).toHaveURL(/\/trainers$/);
    await expect(page.getByRole("heading", { name: /Trainer Management/i })).toBeVisible();

    await page.getByRole("link", { name: /Line Dance Home/i }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("heading", { name: "Choreography Search" })).toBeVisible();

    await page.getByRole("link", { name: /Choreographies/i }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("button", { name: /Add New Choreography/i })).toBeVisible();
  });

  test("keeps the total sort icon upright in both directions", async ({ page }) => {
    await page.route("**/api/authors/stats", (route) =>
      route.fulfill({
        json: [
          { name: "Alice", total: 3, by_level: {} },
          { name: "Bob", total: 1, by_level: {} },
        ],
      }),
    );
    await page.goto("/choreographers");
    const total = page.getByRole("columnheader", { name: "Total" });
    const icon = total.locator("svg");
    const rows = page.locator(".choreographers-table tbody tr");
    const expectUpright = async () => {
      const direction = await icon.evaluate((element) => {
        const matrix = (element as SVGSVGElement).getScreenCTM();
        return matrix && { x: matrix.a, y: matrix.d };
      });
      expect(direction?.x).toBeGreaterThan(0);
      expect(direction?.y).toBeGreaterThan(0);
    };

    await expect(total).toHaveAttribute("aria-sort", "descending");
    await expect(icon).toHaveClass(/lucide-arrow-down-wide-narrow/);
    await expect(rows.first()).toContainText("Alice");
    await expectUpright();

    await total.click();
    await expect(total).toHaveAttribute("aria-sort", "ascending");
    await expect(icon).toHaveClass(/lucide-arrow-up-narrow-wide/);
    await expect(rows.first()).toContainText("Bob");
    await expectUpright();
  });
});
