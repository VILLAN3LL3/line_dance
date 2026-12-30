import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { getApiErrorMessage } from "../../../shared/http/apiErrors";
import type { CopperKnobDance } from "../../../types";
import { fetchCopperKnobStatus, searchCopperKnob } from "../api";

type SearchType = "all" | "title" | "music" | "choreographer";
const statusKey = ["copperknob", "status"] as const;

export function useCopperKnobSearch() {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<SearchType>("all");
  const [selected, setSelected] = useState<CopperKnobDance | null>(null);
  const queryClient = useQueryClient();
  const status = useQuery({ queryKey: statusKey, queryFn: () => fetchCopperKnobStatus() });
  const search = useMutation({
    mutationFn: (input: { query: string; type: SearchType }) =>
      searchCopperKnob(input.query, input.type),
    onError: async (error) => {
      if (getApiErrorMessage(error) === "disabled") {
        await queryClient.invalidateQueries({ queryKey: statusKey });
      }
    },
  });
  return {
    state: {
      enabled: status.data?.enabled === true,
      statusError: status.isError,
      query,
      type,
      results: search.data?.data ?? [],
      skipped: search.data?.skipped ?? 0,
      selected,
      searched: search.isSuccess,
      isSearching: search.isPending,
      error: search.isError && getApiErrorMessage(search.error) !== "disabled",
    },
    actions: {
      select: setSelected,
      setQuery: (value: string) => {
        setQuery(value);
        search.reset();
      },
      setType: (value: SearchType) => {
        setType(value);
        search.reset();
      },
      search: () => {
        if (query.trim()) search.mutate({ query: query.trim(), type });
      },
    },
  };
}

export type CopperKnobSearchViewModel = ReturnType<typeof useCopperKnobSearch>;
