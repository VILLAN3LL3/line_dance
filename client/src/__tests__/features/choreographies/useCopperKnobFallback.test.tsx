import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  fetchCopperKnobStatus,
  searchCopperKnobWithMatches,
} from "../../../features/choreographies/api";
import { useCopperKnobFallback } from "../../../features/choreographies/viewmodels/useCopperKnobFallback";
import { createQueryWrapper } from "../../helpers/renderWithQueryClient";

vi.mock("../../../features/choreographies/api", () => ({
  fetchCopperKnobStatus: vi.fn(),
  searchCopperKnobWithMatches: vi.fn(),
}));

const dance = {
  ref: "ABC123",
  title: "Example",
  choreographer: "Jane",
  count: "32",
  wall: "4",
  level: "Beginner",
  music: "Song - Artist",
  url: "https://www.copperknob.co.uk/stepsheets/ABC123/example",
  matches: [],
};

describe("useCopperKnobFallback", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(fetchCopperKnobStatus).mockResolvedValue({ enabled: true });
    vi.mocked(searchCopperKnobWithMatches).mockResolvedValue({ data: [dance], skipped: 0 });
  });

  it("searches both fields independently and merges duplicate references", async () => {
    const { result } = renderHook(
      () => useCopperKnobFallback({ search: " Example ", song_artist: " Artist " }, true),
      { wrapper: createQueryWrapper().wrapper },
    );
    await waitFor(() => expect(result.current.dances).toHaveLength(1));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(searchCopperKnobWithMatches).toHaveBeenCalledWith("Example", "title");
    expect(searchCopperKnobWithMatches).toHaveBeenCalledWith("Artist", "music");
    expect(result.current.dances).toEqual([dance]);
  });

  it("does not search when disabled or without a text term", async () => {
    vi.mocked(fetchCopperKnobStatus).mockResolvedValue({ enabled: false });
    const { result, rerender } = renderHook(
      ({ search }) => useCopperKnobFallback({ search }, true),
      { wrapper: createQueryWrapper().wrapper, initialProps: { search: "  " } },
    );
    expect(fetchCopperKnobStatus).not.toHaveBeenCalled();
    rerender({ search: "Example" });
    await waitFor(() => expect(fetchCopperKnobStatus).toHaveBeenCalledOnce());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.visible).toBe(false);
    expect(searchCopperKnobWithMatches).not.toHaveBeenCalled();
  });

  it("reports a partial failure while preserving results from the other search", async () => {
    vi.mocked(searchCopperKnobWithMatches).mockImplementation(async (_term, type) => {
      if (type === "music") throw new Error("unavailable");
      return { data: [dance], skipped: 1 };
    });
    const { result } = renderHook(
      () => useCopperKnobFallback({ search: "Example", song_artist: "Artist" }, true),
      { wrapper: createQueryWrapper().wrapper },
    );
    await waitFor(() => expect(result.current.error).toBe(true));
    expect(result.current.dances).toEqual([dance]);
    expect(result.current.skipped).toBe(1);
  });

  it("hides old results when the fallback becomes inactive", async () => {
    const { result, rerender } = renderHook(
      ({ active }) => useCopperKnobFallback({ song_artist: "Artist" }, active),
      { wrapper: createQueryWrapper().wrapper, initialProps: { active: true } },
    );
    await waitFor(() => expect(result.current.dances).toHaveLength(1));
    rerender({ active: false });
    expect(result.current.visible).toBe(false);
    expect(result.current.dances).toEqual([]);
  });
});
