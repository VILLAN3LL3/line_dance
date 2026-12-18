import { expect, test } from "@playwright/test";

import {
  archiveDanceGroupViaApi,
  createArchivableDanceGroupViaApi,
  createDanceGroupViaApi,
  createNonArchivableDanceGroupViaApi,
} from "../helpers/api";

test.describe("Dance Group Archive", () => {
  test("archives a group from the list and reactivates it from the archive", async ({
    page,
    request,
  }) => {
    const groupName = `E2E Archive Group ${Date.now()}`;
    await createArchivableDanceGroupViaApi(request, groupName);

    await page.goto("/admin/dance-groups");
    const groupCard = page.locator(".group-card", { hasText: groupName });
    await expect(groupCard).toBeVisible();

    page.once("dialog", async (dialog) => {
      await dialog.accept();
    });
    await groupCard.getByRole("button", { name: `Archive ${groupName}` }).click();
    await expect(page.locator(".group-card", { hasText: groupName })).toHaveCount(0);

    await page.goto("/admin/dance-groups/archive");
    await expect(page.getByRole("heading", { name: "Archived Dance Groups" })).toBeVisible();
    const archivedCard = page.locator(".group-card", { hasText: groupName });
    await expect(archivedCard).toBeVisible();

    await archivedCard.getByRole("button", { name: `Reactivate ${groupName}` }).click();
    await expect(page.locator(".group-card", { hasText: groupName })).toHaveCount(0);

    await page.goto("/admin/dance-groups");
    await expect(page.locator(".group-card", { hasText: groupName })).toBeVisible();
  });

  test("disables archiving for a group with a planned course", async ({ page, request }) => {
    const groupName = `E2E Planned Group ${Date.now()}`;
    await createNonArchivableDanceGroupViaApi(request, groupName);

    await page.goto("/admin/dance-groups");
    const archiveButton = page
      .locator(".group-card", { hasText: groupName })
      .getByRole("button", { name: `Archive ${groupName}` });
    await expect(archiveButton).toBeDisabled();
    await expect(archiveButton).toHaveAttribute("title", /.+/);
  });

  test("shows an archived group as read-only on its detail page", async ({ page, request }) => {
    const groupName = `E2E Archived Detail ${Date.now()}`;
    const groupId = await createDanceGroupViaApi(request, groupName);
    await archiveDanceGroupViaApi(request, groupId);

    await page.goto(`/admin/dance-groups/${groupId}`);
    await expect(page.getByRole("heading", { name: groupName, exact: true })).toBeVisible();
    await expect(page.getByText("Archived", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Reactivate/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /New Course/i })).toHaveCount(0);
  });
});
