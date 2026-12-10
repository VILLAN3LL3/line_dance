import type { LevelOption } from "../../../types";

export interface MinLevelOption {
  value: number;
  label: string;
}

/** The value that lets every level into the box. */
export const ALL_LEVELS_VALUE = 0;

/**
 * Choices for the minimum level, lowest first. A saved value that no level has any more (e.g. the
 * level was removed) stays selectable, so the select never shows a level the user did not choose.
 */
export function buildMinLevelOptions(
  levels: readonly LevelOption[],
  selectedValue: number,
): MinLevelOption[] {
  const byValue = new Map<number, string>();
  [...levels]
    .sort((a, b) => a.value - b.value || a.name.localeCompare(b.name))
    .filter((level) => level.value > ALL_LEVELS_VALUE)
    .forEach((level) => {
      if (!byValue.has(level.value)) byValue.set(level.value, `${level.name} and above`);
    });
  if (selectedValue > ALL_LEVELS_VALUE && !byValue.has(selectedValue)) {
    byValue.set(selectedValue, `Level value ${selectedValue} and above`);
  }
  return [
    { value: ALL_LEVELS_VALUE, label: "All levels" },
    ...[...byValue].sort(([a], [b]) => a - b).map(([value, label]) => ({ value, label })),
  ];
}
