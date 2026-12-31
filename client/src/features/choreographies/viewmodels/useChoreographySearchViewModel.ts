import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { openInNewTab } from "../../../shared/browser/window";
import { storage } from "../../../shared/storage/storage";
import type { Choreography, SearchFilters } from "../../../types";
import { deleteChoreography, searchChoreographies } from "../api";
import {
  areFiltersEqual,
  DISPLAY_MODE_STORAGE_KEY,
  parseDisplayMode,
  parseFiltersParam,
  resolveInitialFilters,
  type DisplayMode,
} from "../model/search-session";
import { buildChoreographyEditPath } from "../model/choreography-paths";
import { choreographyKeys } from "../queryKeys";
import { useChoreographyCardViewModel } from "./useChoreographyCardViewModel";
import { useChoreographyTableViewModel } from "./useChoreographyTableViewModel";
import { useCopperKnobFallback } from "./useCopperKnobFallback";
import { useSearchBarViewModel } from "./useSearchBarViewModel";

type View = "list" | "detail";

// The search page always shows every match, so one oversized page replaces server pagination.
const ALL_RESULTS = { page: 1, limit: 10000 };

/** ViewModel for the choreography search page: filters, display mode, results and delete flow. */
export const useChoreographySearchViewModel = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const routeFilters = (location.state as { initialFilters?: SearchFilters } | null)
    ?.initialFilters;

  const [view, setView] = useState<View>("list");
  const [displayMode, setDisplayMode] = useState<DisplayMode>(() =>
    parseDisplayMode(storage.getString(DISPLAY_MODE_STORAGE_KEY)),
  );
  const [currentFilters, setCurrentFilters] = useState<SearchFilters>(() =>
    resolveInitialFilters({
      routeFilters,
      urlFilters: parseFiltersParam(new URLSearchParams(location.search).get("filters")),
    }),
  );
  const [previousLocationKey, setPreviousLocationKey] = useState(location.key);
  const [selectedChoreography, setSelectedChoreography] = useState<Choreography | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (previousLocationKey !== location.key) {
    setPreviousLocationKey(location.key);
    const navigationFilters = resolveInitialFilters({
      routeFilters,
      urlFilters: parseFiltersParam(new URLSearchParams(location.search).get("filters")),
    });
    if (!areFiltersEqual(currentFilters, navigationFilters)) setCurrentFilters(navigationFilters);
  }

  const resultsQuery = useQuery({
    queryKey: choreographyKeys.search(currentFilters),
    queryFn: () => searchChoreographies({ ...currentFilters, ...ALL_RESULTS }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteChoreography(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: choreographyKeys.all }),
  });

  useEffect(() => {
    // Convert incoming router state to a durable URL before clearing the state.
    if (!routeFilters) return;
    const params = new URLSearchParams(location.search);
    params.set("filters", JSON.stringify(routeFilters));
    void navigate(
      { pathname: location.pathname, search: `?${params.toString()}`, hash: location.hash },
      { replace: true, state: null },
    );
  }, [routeFilters, location.pathname, location.search, location.hash, navigate]);

  useEffect(() => {
    storage.setString(DISPLAY_MODE_STORAGE_KEY, displayMode);
  }, [displayMode]);

  useEffect(() => {
    if (resultsQuery.error) console.error(resultsQuery.error);
  }, [resultsQuery.error]);

  const choreographies = resultsQuery.data?.data ?? [];
  const error = actionError ?? (resultsQuery.isError ? "Failed to load choreographies" : null);
  const isLoading = resultsQuery.isFetching || deleteMutation.isPending;
  const copperKnobFallback = useCopperKnobFallback(
    currentFilters,
    view === "list" && resultsQuery.isSuccess && !isLoading && choreographies.length === 0,
  );

  const search = async (filters: SearchFilters) => {
    setActionError(null);
    if (areFiltersEqual(filters, currentFilters)) {
      await resultsQuery.refetch();
      return;
    }
    setCurrentFilters(filters);
    const params = new URLSearchParams(location.search);
    if (Object.keys(filters).length === 0) {
      params.delete("filters");
    } else {
      params.set("filters", JSON.stringify(filters));
    }
    const query = params.toString();
    void navigate(
      { pathname: location.pathname, search: query ? `?${query}` : "", hash: location.hash },
      { replace: true, state: null },
    );
  };

  const searchBar = useSearchBarViewModel({
    filters: currentFilters,
    onSearch: search,
    isLoading,
  });
  const table = useChoreographyTableViewModel(choreographies);
  const cardViewModel = useChoreographyCardViewModel();

  const selectChoreography = (id: number) => {
    const choreography = choreographies.find((item) => item.id === id);
    if (choreography) {
      setSelectedChoreography(choreography);
      setView("detail");
    }
  };

  const removeChoreography = async (id: number) => {
    setActionError(null);
    try {
      await deleteMutation.mutateAsync(id);
      setView("list");
    } catch (err) {
      setActionError("Failed to delete choreography");
      console.error(err);
    }
  };

  return {
    state: {
      view,
      displayMode,
      choreographies,
      selectedChoreography,
      currentFilters,
      isLoading,
      error,
      searchBar,
      table,
      cardViewModel,
      copperKnobFallback,
    },
    actions: {
      search,
      changeDisplayMode: setDisplayMode,
      selectChoreography,
      showList: () => setView("list"),
      removeChoreography,
      addChoreography: () => void navigate("/choreographies/new"),
      editChoreography: (id: number) => openInNewTab(buildChoreographyEditPath(id)),
    },
  };
};
