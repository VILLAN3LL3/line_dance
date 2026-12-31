import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  fetchCopperKnobDance,
  fetchCopperKnobStatus,
  searchCopperKnob,
} from "../../../features/choreographies/api";
import { useCopperKnobSearch } from "../../../features/choreographies/viewmodels/useCopperKnobSearch";
import { CopperKnobSearch } from "../../../features/choreographies/views/form/CopperKnobSearch";
import { createQueryWrapper } from "../../helpers/renderWithQueryClient";

vi.mock("../../../features/choreographies/api", () => ({
  fetchCopperKnobStatus: vi.fn(),
  fetchCopperKnobDance: vi.fn(),
  searchCopperKnob: vi.fn(),
}));

const dance = {
  ref: "ABC123",
  title: "Example",
  choreographer: "Jane",
  count: "32",
  wall: "4",
  level: "Beginner",
  music: "Song",
  url: "https://www.copperknob.co.uk/stepsheets/ABC123/example",
};

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(fetchCopperKnobStatus).mockResolvedValue({ enabled: true });
  vi.mocked(fetchCopperKnobDance).mockResolvedValue(dance);
  vi.mocked(searchCopperKnob).mockResolvedValue({ data: [dance], skipped: 0 });
});

describe("CopperKnob search", () => {
  it("searches on demand and returns results", async () => {
    vi.mocked(searchCopperKnob).mockResolvedValue({ data: [dance], skipped: 2 });
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useCopperKnobSearch(), { wrapper });
    await waitFor(() => expect(result.current.state.enabled).toBe(true));
    act(() => result.current.actions.setQuery(" Example "));
    act(() => result.current.actions.search());
    await waitFor(() => expect(result.current.state.results).toEqual([dance]));
    expect(result.current.state.skipped).toBe(2);
    expect(result.current.state.resultsOpen).toBe(true);
    expect(searchCopperKnob).toHaveBeenCalledWith("Example", "all");
    act(() => result.current.actions.closeResults());
    expect(result.current.state.resultsOpen).toBe(false);
    act(() => result.current.actions.openResults());
    expect(result.current.state.resultsOpen).toBe(true);
    act(() => result.current.actions.setQuery("new query"));
    expect(result.current.state.resultsOpen).toBe(false);
  });

  it("reports failed searches and hides the feature when disabled", async () => {
    vi.mocked(searchCopperKnob).mockRejectedValue(new Error("offline"));
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useCopperKnobSearch(), { wrapper });
    await waitFor(() => expect(result.current.state.enabled).toBe(true));
    act(() => result.current.actions.setQuery("dance"));
    act(() => result.current.actions.search());
    await waitFor(() =>
      expect(result.current.state.errorMessage).toBe(
        "CopperKnob search is temporarily unavailable.",
      ),
    );
    vi.mocked(fetchCopperKnobStatus).mockResolvedValue({ enabled: false });
    const disabled = renderHook(() => useCopperKnobSearch(), createQueryWrapper());
    await waitFor(() => expect(fetchCopperKnobStatus).toHaveBeenCalledTimes(2));
    expect(disabled.result.current.state.enabled).toBe(false);
  });

  it("shows a selectable result in the dropdown and handles keyboard controls", () => {
    const onSelect = vi.fn();
    const viewModel = {
      state: {
        enabled: true,
        statusError: false,
        query: "Example",
        type: "all" as const,
        results: [dance],
        skipped: 1,
        selected: null,
        resultsOpen: true,
        searched: true,
        isSearching: false,
        errorMessage: null,
      },
      actions: {
        setQuery: vi.fn(),
        setType: vi.fn(),
        search: vi.fn(),
        select: vi.fn(),
        openResults: vi.fn(),
        closeResults: vi.fn(),
      },
    };
    render(<CopperKnobSearch viewModel={viewModel} onSelect={onSelect} />);
    expect(screen.getByRole("list", { name: "CopperKnob search results" })).toBeVisible();
    expect(screen.getByRole("button", { name: /Example.*Jane/ })).toBeVisible();
    expect(screen.getByText("Beginner").closest(".level-badge")).toHaveClass(
      "level-color-beginner-base",
    );
    expect(screen.getByRole("status")).toHaveTextContent("1 result(s)");
    fireEvent.keyDown(screen.getByLabelText("Find a dance on CopperKnob"), { key: "Enter" });
    expect(viewModel.actions.search).toHaveBeenCalledOnce();
    fireEvent.keyDown(screen.getByLabelText("Find a dance on CopperKnob"), { key: "Escape" });
    expect(viewModel.actions.closeResults).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: /Example.*Jane/ }));
    expect(viewModel.actions.select).toHaveBeenCalledWith(dance);
    expect(onSelect).toHaveBeenCalledWith(dance);
  });

  it("searches with the selected filter type, defaulting to all", async () => {
    const { wrapper } = createQueryWrapper();
    const { result } = renderHook(() => useCopperKnobSearch(), { wrapper });
    await waitFor(() => expect(result.current.state.enabled).toBe(true));
    expect(result.current.state.type).toBe("all");
    act(() => result.current.actions.setType("music"));
    act(() => result.current.actions.setQuery("Song"));
    expect(result.current.state.type).toBe("music");
    act(() => result.current.actions.search());
    await waitFor(() => expect(searchCopperKnob).toHaveBeenCalledWith("Song", "music"));
  });

  it("retrieves a reference directly and lets the user select the result", async () => {
    const onSelect = vi.fn();
    function Search() {
      const viewModel = useCopperKnobSearch();
      return <CopperKnobSearch viewModel={viewModel} onSelect={onSelect} />;
    }
    render(<Search />, createQueryWrapper());
    fireEvent.click(await screen.findByRole("radio", { name: "Ref" }));
    const input = screen.getByLabelText("Find a dance on CopperKnob");
    expect(input).toHaveAttribute("placeholder", "CopperKnob reference");
    fireEvent.change(input, { target: { value: " abc123 " } });
    fireEvent.click(screen.getByRole("button", { name: "Search CopperKnob" }));
    expect(await screen.findByRole("button", { name: /Example.*Jane/ })).toBeVisible();
    expect(fetchCopperKnobDance).toHaveBeenCalledWith("ABC123");
    expect(searchCopperKnob).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: /Example.*Jane/ }));
    expect(onSelect).toHaveBeenCalledWith(dance);
  });

  it.each([
    ["Invalid CopperKnob reference", "Enter a valid CopperKnob reference."],
    ["not_found", "No dance found for this CopperKnob reference."],
    ["unavailable", "CopperKnob search is temporarily unavailable."],
  ])(
    "shows the reference error %s and clears it when the filter changes",
    async (apiError, message) => {
      vi.mocked(fetchCopperKnobDance).mockRejectedValue({
        isAxiosError: true,
        response: { data: { error: apiError } },
      });
      const { result } = renderHook(() => useCopperKnobSearch(), createQueryWrapper());
      await waitFor(() => expect(result.current.state.enabled).toBe(true));
      act(() => result.current.actions.setType("ref"));
      act(() => result.current.actions.setQuery("invalid"));
      act(() => result.current.actions.search());
      await waitFor(() => expect(result.current.state.errorMessage).toBe(message));
      expect(result.current.state.results).toEqual([]);
      expect(searchCopperKnob).not.toHaveBeenCalled();
      act(() => result.current.actions.setType("all"));
      expect(result.current.state.errorMessage).toBeNull();
    },
  );

  it("renders filter radio buttons with all selected and reports changes", () => {
    const viewModel = {
      state: {
        enabled: true,
        statusError: false,
        query: "",
        type: "all" as const,
        results: [],
        skipped: 0,
        selected: null,
        resultsOpen: false,
        searched: false,
        isSearching: false,
        errorMessage: null,
      },
      actions: {
        setQuery: vi.fn(),
        setType: vi.fn(),
        search: vi.fn(),
        select: vi.fn(),
        openResults: vi.fn(),
        closeResults: vi.fn(),
      },
    };
    render(<CopperKnobSearch viewModel={viewModel} onSelect={vi.fn()} />);
    expect(screen.getByRole("radiogroup", { name: "Search in" })).toBeVisible();
    expect(screen.getByRole("radio", { name: "All" })).toBeChecked();
    fireEvent.click(screen.getByRole("radio", { name: "Choreographer" }));
    expect(viewModel.actions.setType).toHaveBeenCalledWith("choreographer");
  });

  it("keeps the original source metadata available for review after selection", () => {
    const viewModel = {
      state: {
        enabled: true,
        statusError: false,
        query: "Example",
        type: "all" as const,
        results: [dance],
        skipped: 0,
        selected: { ...dance, wall: null },
        resultsOpen: false,
        searched: true,
        isSearching: false,
        errorMessage: null,
      },
      actions: {
        setQuery: vi.fn(),
        setType: vi.fn(),
        search: vi.fn(),
        select: vi.fn(),
        openResults: vi.fn(),
        closeResults: vi.fn(),
      },
    };
    render(<CopperKnobSearch viewModel={viewModel} sourceUrl={dance.url} onSelect={vi.fn()} />);
    expect(screen.getByText(/fields that could not be recognized/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "CopperKnob" })).toHaveAttribute("href", dance.url);
    expect(screen.getByText("Jane")).not.toBeVisible();
    fireEvent.click(screen.getByText("Original CopperKnob metadata"));
    expect(screen.getByText("Unavailable")).toBeInTheDocument();
    expect(screen.getByText("Jane")).toBeVisible();
  });
});
