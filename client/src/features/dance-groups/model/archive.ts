import type { DanceGroup } from "../../../types";

export const ARCHIVE_BLOCKED_HINT =
  "Only groups without running or planned courses can be archived.";

export const ARCHIVE_CONFIRMATION =
  "Archive this dance group? It disappears from the list and can no longer be changed until it is reactivated.";

/** Tooltip for the archive button; null when the group can be archived. */
export const getArchiveBlockedHint = (group: Pick<DanceGroup, "can_archive">): string | null =>
  group.can_archive ? null : ARCHIVE_BLOCKED_HINT;

export const isGroupArchived = (
  group: Pick<DanceGroup, "archived_at"> | null | undefined,
): boolean => Boolean(group?.archived_at);
