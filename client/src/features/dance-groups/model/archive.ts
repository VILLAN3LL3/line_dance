import type { DanceGroup } from "../../../types";

export const ARCHIVE_CONFIRMATION =
  "Archive this dance group? It disappears from the list and can no longer be changed until it is reactivated.";

export const isGroupArchived = (
  group: Pick<DanceGroup, "archived_at"> | null | undefined,
): boolean => Boolean(group?.archived_at);
