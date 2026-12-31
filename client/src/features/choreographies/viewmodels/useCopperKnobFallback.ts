import { useQuery } from "@tanstack/react-query";

import type { CopperKnobMatchedDance, SearchFilters } from "../../../types";
import { fetchCopperKnobStatus, searchCopperKnobWithMatches } from "../api";

export function useCopperKnobFallback(filters: SearchFilters, active: boolean) {
  const title = filters.search?.trim() ?? "";
  const music = filters.song_artist?.trim() ?? "";
  const eligible = active && Boolean(title || music);
  const status = useQuery({
    queryKey: ["copperknob", "status"],
    queryFn: () => fetchCopperKnobStatus(),
    enabled: eligible,
    staleTime: 5 * 60_000,
  });
  const enabled = eligible && status.data?.enabled === true && !status.isError;
  const titleQuery = useQuery({
    queryKey: ["copperknob", "search-matches", "title", title],
    queryFn: () => searchCopperKnobWithMatches(title, "title"),
    enabled: enabled && Boolean(title),
  });
  const musicQuery = useQuery({
    queryKey: ["copperknob", "search-matches", "music", music],
    queryFn: () => searchCopperKnobWithMatches(music, "music"),
    enabled: enabled && Boolean(music),
  });

  const dances = new Map<string, CopperKnobMatchedDance>();
  for (const dance of [
    ...(title ? (titleQuery.data?.data ?? []) : []),
    ...(music ? (musicQuery.data?.data ?? []) : []),
  ]) {
    dances.set(dance.ref, dance);
  }
  return {
    visible: eligible && (status.isFetching || status.isError || status.data?.enabled === true),
    loading:
      eligible &&
      (status.isFetching ||
        (enabled &&
          ((Boolean(title) && titleQuery.isFetching) ||
            (Boolean(music) && musicQuery.isFetching)))),
    error:
      eligible &&
      (status.isError ||
        (enabled &&
          ((Boolean(title) && titleQuery.isError) || (Boolean(music) && musicQuery.isError)))),
    dances: enabled ? [...dances.values()] : [],
    skipped:
      (title ? (titleQuery.data?.skipped ?? 0) : 0) + (music ? (musicQuery.data?.skipped ?? 0) : 0),
  };
}

export type CopperKnobFallback = ReturnType<typeof useCopperKnobFallback>;
