import type { SearchFilters } from "../../../types";

export type DisplayMode = "card" | "table";

export const DISPLAY_MODE_STORAGE_KEY = "displayMode";

export const parseDisplayMode = (stored: string | null): DisplayMode =>
  stored === "card" || stored === "table" ? stored : "card";

/** Parses the `?filters=` query value; malformed JSON is ignored. */
export const parseFiltersParam = (param: string | null): SearchFilters | undefined => {
  if (!param) return undefined;
  try {
    const parsed: unknown = JSON.parse(param);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) return undefined;
    return parsed as SearchFilters;
  } catch {
    return undefined;
  }
};

interface InitialFilterSources {
  routeFilters?: SearchFilters;
  urlFilters?: SearchFilters;
}

/** Same-tab navigation takes precedence over the URL. */
export const resolveInitialFilters = ({
  routeFilters,
  urlFilters,
}: InitialFilterSources): SearchFilters => routeFilters ?? urlFilters ?? {};

export const areFiltersEqual = (left: SearchFilters, right: SearchFilters): boolean =>
  JSON.stringify(left) === JSON.stringify(right);
