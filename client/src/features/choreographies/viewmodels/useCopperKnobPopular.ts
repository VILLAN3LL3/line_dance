import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { getApiErrorMessage } from "../../../shared/http/apiErrors";
import { fetchCopperKnobPopular, fetchCopperKnobStatus } from "../api";

const PAGE_SIZE = 12;

export function useCopperKnobPopular(active: boolean) {
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const status = useQuery({
    queryKey: ["copperknob", "status"],
    queryFn: () => fetchCopperKnobStatus(),
    enabled: active,
    staleTime: 5 * 60_000,
  });
  const popular = useQuery({
    queryKey: ["copperknob", "popular"],
    queryFn: () => fetchCopperKnobPopular(),
    enabled: active && status.data?.enabled === true,
    staleTime: 5 * 60_000,
  });
  const data = popular.data?.data ?? [];
  const hasMore = visibleCount < data.length;
  const disabled = popular.isError && getApiErrorMessage(popular.error) === "disabled";
  return {
    state: {
      enabled: active && status.data?.enabled === true && !disabled,
      loading: status.isPending || (status.data?.enabled === true && popular.isPending),
      error: status.isError || (popular.isError && !disabled),
      dances: data.slice(0, visibleCount),
      skipped: popular.data?.skipped ?? 0,
      hasMore,
    },
    actions: { showMore: () => setVisibleCount((count) => count + PAGE_SIZE) },
  };
}

export type CopperKnobPopularViewModel = ReturnType<typeof useCopperKnobPopular>;
