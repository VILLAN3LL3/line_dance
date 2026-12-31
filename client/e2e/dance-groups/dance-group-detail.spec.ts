import { expect, test } from "@playwright/test";

import {
  addSessionChoreographyViaApi,
  createChoreographyViaApi,
  createDanceCourseViaApi,
  createDanceGroupViaApi,
  createSessionViaApi,
  updateGroupMaxLevelViaApi,
} from "../helpers/api";

test.describe("Dance Group Detail", () => {
  test("supports setting max level and creating courses", async ({ page, request }) => {
    const groupName = `E2E Main Group ${Date.now()}`;
    const groupId = await createDanceGroupViaApi(request, groupName);
    const semester = `WS${new Date().getFullYear()}`;

    await page.goto(`/admin/dance-groups/${groupId}`);
    await expect(page.getByRole("heading", { name: groupName, exact: true })).toBeVisible();

    await page.getByRole("combobox", { name: /Max group level/i }).selectOption({
      label: "BEGINNER",
    });

    await page.getByRole("button", { name: /New Course/i }).click();
    await expect(page).toHaveURL(new RegExp(`/admin/dance-groups/${groupId}/courses/new$`));

    await page.getByLabel(/Course Name/i).fill(`E2E Course ${semester}`);
    await page.getByLabel(/Semester/i).fill(semester);
    await page.getByRole("button", { name: /Create Course/i }).click();

    await expect(page).toHaveURL(new RegExp(`/admin/dance-groups/${groupId}$`));
    await page.getByRole("checkbox", { name: "Planned", exact: true }).check();
    await expect(page.locator(".course-semester", { hasText: semester })).toBeVisible();
  });

  test("exports the before and after course PDFs from the PDF menu", async ({ page, request }) => {
    const groupId = await createDanceGroupViaApi(request, `E2E PDF Group ${Date.now()}`);
    const courseId = await createDanceCourseViaApi(request, groupId, "WS2099", "2099-01-01");
    const sessionId = await createSessionViaApi(request, courseId, "2099-01-01");
    await addSessionChoreographyViaApi(
      request,
      sessionId,
      await createChoreographyViaApi(request, `E2E PDF Dance ${Date.now()}`),
    );

    await page.goto(`/admin/dance-groups/${groupId}`);
    await page.getByRole("checkbox", { name: "Planned", exact: true }).check();
    const toggle = page.getByRole("button", { name: /PDF Export/ });

    await toggle.click();
    await expect(page.getByRole("menuitem")).toHaveText(["Before Course", "After Course"]);
    const before = page.waitForEvent("download");
    await page.getByRole("menuitem", { name: "Before Course" }).click();
    expect((await before).suggestedFilename()).toMatch(/^Kurs-.*\.pdf$/);
    await expect(page.getByRole("menu")).toBeHidden();

    await toggle.click();
    const after = page.waitForEvent("download");
    await page.getByRole("menuitem", { name: "After Course" }).click();
    expect((await after).suggestedFilename()).toMatch(/^Kursabschluss-.*\.pdf$/);
  });

  test("search choreographies applies prefilled learned filters", async ({ page, request }) => {
    const choreoName = `E2E Learned ${Date.now()}`;
    const choreographyId = await createChoreographyViaApi(request, choreoName);
    const groupId = await createDanceGroupViaApi(request, `E2E Learned Group ${Date.now()}`);
    await updateGroupMaxLevelViaApi(request, groupId, 30);
    const courseId = await createDanceCourseViaApi(request, groupId, "WS2024", "2024-01-10");
    const sessionId = await createSessionViaApi(request, courseId, "2024-02-01");
    expect(choreographyId).toBeGreaterThan(0);
    await addSessionChoreographyViaApi(request, sessionId, choreographyId);

    await page.goto(`/admin/dance-groups/${groupId}`);
    await expect(page.getByRole("button", { name: /Search Choreographies/i })).toBeVisible();
    await page.getByRole("button", { name: /Search Choreographies/i }).click();

    await expect(page).toHaveURL((url) => url.pathname === "/" && url.searchParams.has("filters"));
    const filters = JSON.parse(new URL(page.url()).searchParams.get("filters") ?? "{}");
    expect(filters).toMatchObject({ step_figures_match_mode: "exact", max_level_value: 30 });
    expect(filters.step_figures).toContain("Vine");
    await page.reload();
    await page.getByRole("button", { name: /Advanced Filters/i }).click();
    await expect(page.getByRole("radio", { name: /Up to max level/i })).toBeChecked();
    await expect(page.locator("#max-level-select")).toHaveValue("30");
    await expect(page.locator(".filter-tag", { hasText: "Vine" })).toBeVisible();
  });

  test("supports course status filters and deleting a course", async ({ page, request }) => {
    const now = Date.now();
    const groupId = await createDanceGroupViaApi(request, `E2E Status Group ${now}`);

    const runningSemester = `RUN-${now}`;
    const plannedSemester = `PLAN-${now}`;
    const passedSemester = `PASS-${now}`;

    await createDanceCourseViaApi(request, groupId, runningSemester, "2020-01-10");
    const plannedCourseId = await createDanceCourseViaApi(
      request,
      groupId,
      plannedSemester,
      "2099-01-10",
    );
    const passedCourseId = await createDanceCourseViaApi(
      request,
      groupId,
      passedSemester,
      "2020-01-01",
    );
    await createSessionViaApi(request, passedCourseId, "2000-01-01");
    expect(plannedCourseId).toBeGreaterThan(0);

    await page.goto(`/admin/dance-groups/${groupId}`);

    await expect(page.locator(".course-semester", { hasText: runningSemester })).toBeVisible();
    await expect(page.locator(".course-semester", { hasText: plannedSemester })).toHaveCount(0);
    await expect(page.locator(".course-semester", { hasText: passedSemester })).toHaveCount(0);

    await page.getByRole("checkbox", { name: "Planned", exact: true }).check();
    await expect(page.locator(".course-semester", { hasText: plannedSemester })).toBeVisible();

    await page.getByRole("checkbox", { name: "Passed", exact: true }).check();
    await expect(page.locator(".course-semester", { hasText: passedSemester })).toBeVisible();

    page.once("dialog", async (dialog) => {
      await dialog.accept();
    });
    await page
      .locator(".course-item", { hasText: plannedSemester })
      .getByRole("button", { name: /^Delete$/i })
      .click();
    await expect(page.getByText(plannedSemester)).toHaveCount(0);
  });
});
