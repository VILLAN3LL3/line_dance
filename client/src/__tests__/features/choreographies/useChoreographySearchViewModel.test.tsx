import { QueryClientProvider } from "@tanstack/react-query";
import { ReactNode } from "react";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { act, renderHook, waitFor } from "@testing-library/react";

import {
  deleteChoreography,
  fetchCopperKnobStatus,
  getMaxChoreographyCount,
  searchChoreographies,
  searchCopperKnobWithMatches,
} from "../../../features/choreographies/api";
import {
  getAuthors,
  getGenres,
  getLevels,
  getStepFigures,
  getTags,
} from "../../../features/metadata/api";
import { getSavedFilterConfigurations } from "../../../features/saved-filters/api";
import { useChoreographySearchViewModel } from "../../../features/choreographies/viewmodels/useChoreographySearchViewModel";
import { createQueryClient } from "../../../shared/query/queryClient";

import type { SearchFilters } from "../../../types";

vi.mock("../../../features/choreographies/api", () => ({
  searchChoreographies: vi.fn(),
  deleteChoreography: vi.fn(),
  getMaxChoreographyCount: vi.fn(),
  fetchCopperKnobStatus: vi.fn(),
  searchCopperKnobWithMatches: vi.fn(),
}));
vi.mock("../../../features/metadata/api", () => ({
  getAuthors: vi.fn(),
  getLevels: vi.fn(),
  getStepFigures: vi.fn(),
  getTags: vi.fn(),
  getGenres: vi.fn(),
}));
vi.mock("../../../features/saved-filters/api", () => ({
  getSavedFilterConfigurations: vi.fn(),
}));

const choreography = { id: 5, name: "Neon Waltz", level: "Beginner" };
const page = (data: unknown[]) => ({
  data,
  pagination: { page: 1, limit: 10000, total: data.length, totalPages: 1 },
});

function renderViewModel(initialEntry: string | { pathname: string; state: unknown } = "/") {
  const queryClient = createQueryClient();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  return renderHook(
    () => ({
      ...useChoreographySearchViewModel(),
      location: useLocation(),
      navigate: useNavigate(),
    }),
    { wrapper },
  );
}

describe("useChoreographySearchViewModel", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(searchChoreographies).mockResolvedValue(page([choreography]) as never);
    vi.mocked(fetchCopperKnobStatus).mockResolvedValue({ enabled: true });
    vi.mocked(searchCopperKnobWithMatches).mockResolvedValue({ data: [], skipped: 0 });
    vi.mocked(getMaxChoreographyCount).mockResolvedValue(0);
    vi.mocked(getAuthors).mockResolvedValue([]);
    vi.mocked(getLevels).mockResolvedValue([]);
    vi.mocked(getStepFigures).mockResolvedValue([]);
    vi.mocked(getTags).mockResolvedValue([]);
    vi.mocked(getGenres).mockResolvedValue([]);
    vi.mocked(getSavedFilterConfigurations).mockResolvedValue([]);
  });

  it("ignores previously stored filters when the URL has none", async () => {
    localStorage.setItem("currentFilters", JSON.stringify({ search: "neon" }));
    const { result } = renderViewModel();

    await waitFor(() => expect(result.current.state.choreographies).toHaveLength(1));
    expect(searchChoreographies).toHaveBeenCalledWith({ page: 1, limit: 10000 });
    expect(result.current.state.searchBar.state.values.searchTerm).toBe("");
    expect(JSON.parse(localStorage.getItem("currentFilters") ?? "{}")).toEqual({ search: "neon" });
  });

  it("loads and executes URL filters instead of stored filters", async () => {
    const filters = { search: "Tanz & Spaß", authors: ["Alice", "Bob"], min_bpm: 90 };
    localStorage.setItem("currentFilters", JSON.stringify({ search: "stored" }));
    const { result } = renderViewModel(`/?filters=${encodeURIComponent(JSON.stringify(filters))}`);

    await waitFor(() => expect(result.current.state.choreographies).toHaveLength(1));
    expect(searchChoreographies).toHaveBeenCalledWith({ ...filters, page: 1, limit: 10000 });
    expect(result.current.state.searchBar.state.values.searchTerm).toBe("Tanz & Spaß");
    expect(result.current.state.searchBar.state.values.selectedAuthors).toEqual(["Alice", "Bob"]);
    expect(new URLSearchParams(result.current.location.search).get("filters")).toBe(
      JSON.stringify(filters),
    );
  });

  it("converts router state to a durable URL and clears the state", async () => {
    const initialFilters: SearchFilters = { search: "route" };
    localStorage.setItem("currentFilters", JSON.stringify({ search: "stored" }));
    const { result } = renderViewModel({ pathname: "/", state: { initialFilters } });

    await waitFor(() => expect(result.current.state.choreographies).toHaveLength(1));
    expect(result.current.state.currentFilters).toEqual(initialFilters);
    await waitFor(() => expect(result.current.location.state).toBeNull());
    expect(new URLSearchParams(result.current.location.search).get("filters")).toBe(
      JSON.stringify(initialFilters),
    );
  });

  it("remembers the display mode", async () => {
    const { result } = renderViewModel();
    await waitFor(() => expect(result.current.state.isLoading).toBe(false));
    act(() => result.current.actions.changeDisplayMode("table"));
    expect(localStorage.getItem("displayMode")).toBe("table");
  });

  it("searches with new filters and reloads for identical ones", async () => {
    const { result, unmount } = renderViewModel("/?other=value#section");
    await waitFor(() => expect(result.current.state.isLoading).toBe(false));

    await act(() => result.current.actions.search({ search: "a" }));
    await waitFor(() => expect(searchChoreographies).toHaveBeenCalledTimes(2));
    expect(result.current.state.currentFilters).toEqual({ search: "a" });
    expect(new URLSearchParams(result.current.location.search).get("filters")).toBe(
      '{"search":"a"}',
    );
    expect(new URLSearchParams(result.current.location.search).get("other")).toBe("value");
    expect(result.current.location.hash).toBe("#section");
    expect(localStorage.getItem("currentFilters")).toBeNull();

    await act(() => result.current.actions.search({ search: "a" }));
    await waitFor(() => expect(searchChoreographies).toHaveBeenCalledTimes(3));

    const url = `${result.current.location.pathname}${result.current.location.search}`;
    unmount();
    const reloaded = renderViewModel(url);
    await waitFor(() => expect(reloaded.result.current.state.choreographies).toHaveLength(1));
    expect(reloaded.result.current.state.searchBar.state.values.searchTerm).toBe("a");
    expect(searchChoreographies).toHaveBeenLastCalledWith({
      search: "a",
      page: 1,
      limit: 10000,
    });
  });

  it("keeps searches independent across tabs and clears only the current tab", async () => {
    const first = renderViewModel();
    const second = renderViewModel();
    await waitFor(() => expect(first.result.current.state.isLoading).toBe(false));
    await waitFor(() => expect(second.result.current.state.isLoading).toBe(false));

    await act(() => first.result.current.actions.search({ search: "first" }));
    await act(() => second.result.current.actions.search({ search: "second" }));
    await waitFor(() => expect(second.result.current.state.isLoading).toBe(false));
    await act(() => first.result.current.state.searchBar.actions.clearAllFilters());

    expect(first.result.current.location.search).toBe("");
    expect(first.result.current.state.searchBar.state.values.searchTerm).toBe("");
    expect(second.result.current.state.searchBar.state.values.searchTerm).toBe("second");
    expect(new URLSearchParams(second.result.current.location.search).get("filters")).toBe(
      '{"search":"second"}',
    );
  });

  it("updates the search and form when navigating to a different URL", async () => {
    const { result } = renderViewModel("/?filters=%7B%22search%22%3A%22first%22%7D");
    await waitFor(() => expect(result.current.state.isLoading).toBe(false));

    act(() => {
      void result.current.navigate("/?filters=%7B%22search%22%3A%22second%22%7D");
    });
    await waitFor(() =>
      expect(result.current.state.searchBar.state.values.searchTerm).toBe("second"),
    );
    await waitFor(() =>
      expect(searchChoreographies).toHaveBeenCalledWith({
        search: "second",
        page: 1,
        limit: 10000,
      }),
    );
    act(() => {
      void result.current.navigate(-1);
    });
    await waitFor(() =>
      expect(result.current.state.searchBar.state.values.searchTerm).toBe("first"),
    );
  });

  it("reports a load failure", async () => {
    vi.mocked(searchChoreographies).mockRejectedValue(new Error("down"));
    const { result } = renderViewModel();
    await waitFor(() => expect(result.current.state.error).toBe("Failed to load choreographies"));
    expect(fetchCopperKnobStatus).not.toHaveBeenCalled();
  });

  it("only starts the fallback after an empty text search", async () => {
    const { result } = renderViewModel();
    await waitFor(() => expect(result.current.state.isLoading).toBe(false));
    expect(fetchCopperKnobStatus).not.toHaveBeenCalled();
    vi.mocked(searchChoreographies).mockResolvedValue(page([]) as never);
    await act(() => result.current.actions.search({ search: "Example" }));
    await waitFor(() =>
      expect(searchCopperKnobWithMatches).toHaveBeenCalledWith("Example", "title"),
    );
    expect(result.current.state.copperKnobFallback.visible).toBe(true);
    await act(() => result.current.actions.search({ level: ["Beginner"] }));
    await waitFor(() => expect(result.current.state.isLoading).toBe(false));
    expect(result.current.state.copperKnobFallback.visible).toBe(false);
    expect(searchCopperKnobWithMatches).toHaveBeenCalledTimes(1);
  });

  it("shows the detail view for a selected choreography and returns to the list", async () => {
    const { result } = renderViewModel();
    await waitFor(() => expect(result.current.state.choreographies).toHaveLength(1));

    act(() => result.current.actions.selectChoreography(5));
    expect(result.current.state.view).toBe("detail");
    expect(result.current.state.selectedChoreography?.id).toBe(5);

    act(() => result.current.actions.showList());
    expect(result.current.state.view).toBe("list");
  });

  it("deletes a choreography, reloads and returns to the list", async () => {
    vi.mocked(deleteChoreography).mockResolvedValue({ message: "ok" });
    const { result } = renderViewModel();
    await waitFor(() => expect(result.current.state.choreographies).toHaveLength(1));
    act(() => result.current.actions.selectChoreography(5));

    await act(() => result.current.actions.removeChoreography(5));
    expect(deleteChoreography).toHaveBeenCalledWith(5);
    expect(searchChoreographies).toHaveBeenCalledTimes(2);
    expect(result.current.state.view).toBe("list");
  });

  it("keeps the view and shows an error when deletion fails", async () => {
    vi.mocked(deleteChoreography).mockRejectedValue(new Error("nope"));
    const { result } = renderViewModel();
    await waitFor(() => expect(result.current.state.choreographies).toHaveLength(1));
    act(() => result.current.actions.selectChoreography(5));

    await act(() => result.current.actions.removeChoreography(5));
    expect(result.current.state.error).toBe("Failed to delete choreography");
    expect(result.current.state.view).toBe("detail");
  });

  it("navigates to the create page and opens the editor in a new tab", async () => {
    const { result } = renderViewModel();
    await waitFor(() => expect(result.current.state.isLoading).toBe(false));

    act(() => result.current.actions.addChoreography());
    expect(result.current.location.pathname).toBe("/choreographies/new");
    const openSpy = vi.spyOn(globalThis, "open").mockReturnValue(null);
    result.current.actions.editChoreography(5);
    expect(openSpy).toHaveBeenCalledWith("/choreographies/5/edit", "_blank", "noopener,noreferrer");
    openSpy.mockRestore();
  });
});
