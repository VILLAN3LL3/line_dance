import type { Choreography } from "../../../types";

/** Subtitle text for the card header, e.g. "32 C · 4 W"; only the known values are shown. */
export function getCountWallSummary(choreography: Choreography): string | null {
  const parts = [
    choreography.count != null ? `${choreography.count} C` : null,
    choreography.wall_count != null ? `${choreography.wall_count} W` : null,
  ].filter((part): part is string => part !== null);

  return parts.length > 0 ? parts.join(" · ") : null;
}
