import { describe, expect, it } from "vitest";

import {
  ARCHIVE_BLOCKED_HINT,
  getArchiveBlockedHint,
  isGroupArchived,
} from "../../../features/dance-groups/model/archive";
import {
  ARCHIVED_DANCE_GROUPS_PATH,
  coursePath,
  danceGroupPath,
  editCoursePath,
  newCoursePath,
} from "../../../features/dance-groups/model/paths";

describe("archive model", () => {
  it("explains why a group cannot be archived only when it cannot", () => {
    expect(getArchiveBlockedHint({ can_archive: true })).toBeNull();
    expect(getArchiveBlockedHint({ can_archive: false })).toBe(ARCHIVE_BLOCKED_HINT);
  });

  it("treats a group as archived once it has an archive timestamp", () => {
    expect(isGroupArchived({ archived_at: "2024-06-01" })).toBe(true);
    expect(isGroupArchived({ archived_at: null })).toBe(false);
    expect(isGroupArchived(undefined)).toBe(false);
    expect(isGroupArchived(null)).toBe(false);
  });
});

describe("dance group paths", () => {
  it("builds nested routes below /admin/dance-groups", () => {
    expect(danceGroupPath(5)).toBe("/admin/dance-groups/5");
    expect(newCoursePath(5)).toBe("/admin/dance-groups/5/courses/new");
    expect(coursePath(5, 9)).toBe("/admin/dance-groups/5/courses/9");
    expect(editCoursePath(5, 9)).toBe("/admin/dance-groups/5/courses/9/edit");
    expect(ARCHIVED_DANCE_GROUPS_PATH).toBe("/admin/dance-groups/archive");
  });
});
