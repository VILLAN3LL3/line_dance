import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import type { PracticeBaselineRequest, PracticeLogRequest, PracticeSettings } from "../../../types";
import {
  deletePracticeEntry,
  fetchPracticeIntervals,
  fetchPracticeLog,
  fetchPracticeSettings,
  fetchPracticeSuggestions,
  logPractice,
  savePracticeSettings,
  setPracticeBaseline,
} from "../api";
import { LOG_PAGE_SIZE } from "../model/practice-log";
import { practiceKeys } from "../queryKeys";

export function usePracticeSuggestionsQuery() {
  return useQuery({ queryKey: practiceKeys.suggestions, queryFn: fetchPracticeSuggestions });
}

export function usePracticeSettingsQuery() {
  return useQuery({ queryKey: practiceKeys.settings, queryFn: fetchPracticeSettings });
}

/** The interval ladder never changes while the app runs, so it is fetched once. */
export function usePracticeIntervalsQuery() {
  return useQuery({
    queryKey: practiceKeys.intervals,
    queryFn: fetchPracticeIntervals,
    staleTime: Infinity,
  });
}

interface PracticeLogQueryOptions {
  /** Restricts the log to one dance. */
  choreographyId?: number;
  enabled?: boolean;
}

/** The log page by page; `name` is filtered on the server so that every match can be reached. */
export function usePracticeLogQuery(name: string, options: PracticeLogQueryOptions = {}) {
  const q = name.trim();
  const { choreographyId, enabled = true } = options;
  return useInfiniteQuery({
    queryKey: [...practiceKeys.log, q, choreographyId ?? null],
    enabled,
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      fetchPracticeLog({ limit: LOG_PAGE_SIZE, offset: pageParam, q, choreographyId }),
    getNextPageParam: (lastPage, pages) => {
      const loaded = pages.reduce((count, page) => count + page.data.length, 0);
      return lastPage.data.length > 0 && loaded < lastPage.total ? loaded : undefined;
    },
    // Keeping the previous page would show another dance's history while this one loads.
    placeholderData: choreographyId === undefined ? keepPreviousData : undefined,
  });
}

/** Every practice change refreshes the suggestions and the log together. */
export function useLogPracticeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: PracticeLogRequest) => logPractice(request),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: practiceKeys.all }),
  });
}

export function useDeletePracticeEntryMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => deletePracticeEntry(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: practiceKeys.all }),
  });
}

export function useSetBaselineMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: PracticeBaselineRequest) => setPracticeBaseline(request),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: practiceKeys.all }),
  });
}

/** The minimum level changes which dances are in the box, so the suggestions are refreshed too. */
export function useSavePracticeSettingsMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settings: PracticeSettings) => savePracticeSettings(settings),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: practiceKeys.all }),
  });
}
