import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { getApiErrorMessage } from "../../../shared/http/apiErrors";
import type { CopperKnobDance } from "../../../types";
import { fetchCopperKnobDance, fetchCopperKnobStatus, searchCopperKnob } from "../api";

type SearchType = "all" | "title" | "music" | "choreographer" | "ref";
const statusKey = ["copperknob", "status"] as const;

export function useCopperKnobSearch(initialDance?: CopperKnobDance) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<SearchType>("all");
  const [selected, setSelected] = useState<CopperKnobDance | null>(initialDance ?? null);
  const [resultsOpen, setResultsOpen] = useState(false);
  const queryClient = useQueryClient();
  const status = useQuery({ queryKey: statusKey, queryFn: () => fetchCopperKnobStatus() });
  const search = useMutation({
    mutationFn: async (input: { query: string; type: SearchType }) => {
      if (input.type === "ref") {
        const dance = await fetchCopperKnobDance(input.query.toUpperCase());
        return { data: [dance], skipped: 0 };
      }
      return searchCopperKnob(input.query, input.type);
    },
    onError: async (error) => {
      if (getApiErrorMessage(error) === "disabled") {
        await queryClient.invalidateQueries({ queryKey: statusKey });
      }
    },
  });
  const apiError = search.isError ? getApiErrorMessage(search.error) : null;
  let errorMessage: string | null = null;
  if (search.isError && apiError !== "disabled") {
    if (search.variables?.type === "ref" && apiError === "Invalid CopperKnob reference") {
      errorMessage = "Enter a valid CopperKnob reference.";
    } else if (search.variables?.type === "ref" && apiError === "not_found") {
      errorMessage = "No dance found for this CopperKnob reference.";
    } else {
      errorMessage = "CopperKnob search is temporarily unavailable.";
    }
  }
  return {
    state: {
      enabled: status.data?.enabled === true,
      statusError: status.isError,
      query,
      type,
      results: search.data?.data ?? [],
      skipped: search.data?.skipped ?? 0,
      selected,
      resultsOpen,
      searched: search.isSuccess,
      isSearching: search.isPending,
      errorMessage,
    },
    actions: {
      select: setSelected,
      openResults: () => setResultsOpen(true),
      closeResults: () => setResultsOpen(false),
      setQuery: (value: string) => {
        setQuery(value);
        setResultsOpen(false);
        search.reset();
      },
      setType: (value: SearchType) => {
        setType(value);
        search.reset();
      },
      search: () => {
        if (query.trim()) {
          setResultsOpen(true);
          search.mutate({ query: query.trim(), type });
        }
      },
    },
  };
}

export type CopperKnobSearchViewModel = ReturnType<typeof useCopperKnobSearch>;
