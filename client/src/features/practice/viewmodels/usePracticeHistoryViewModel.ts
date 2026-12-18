import { usePracticeLogQuery } from "./usePracticeQueries";

/** The practice history of one dance, newest first, loaded only while its dialog is open. */
export const usePracticeHistoryViewModel = (choreographyId: number | null) => {
  const log = usePracticeLogQuery("", {
    choreographyId: choreographyId ?? undefined,
    enabled: choreographyId !== null,
  });

  const loadMore = () => {
    if (log.hasNextPage && !log.isFetchingNextPage) void log.fetchNextPage();
  };

  return {
    state: {
      entries: log.data?.pages.flatMap((page) => page.data) ?? [],
      isLoading: choreographyId !== null && log.isPending,
      hasMore: log.hasNextPage,
      isLoadingMore: log.isFetchingNextPage,
      error: log.isError ? "Failed to load the practice history" : null,
    },
    actions: { loadMore },
  };
};

export type PracticeHistoryViewModel = ReturnType<typeof usePracticeHistoryViewModel>;
