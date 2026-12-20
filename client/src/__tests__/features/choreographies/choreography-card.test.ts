import { describe, expect, it } from "vitest";

import { getCountWallSummary } from "../../../features/choreographies/model/choreography-card";

import type { Choreography } from "../../../types";

const summary = (count: number | null, wall_count: number | null) =>
  getCountWallSummary({ count, wall_count } as Choreography);

describe("getCountWallSummary", () => {
  it("formats counts and walls as subtitle", () => {
    expect(summary(32, 4)).toBe("32 C · 4 W");
  });

  it("keeps zero values", () => {
    expect(summary(0, 0)).toBe("0 C · 0 W");
  });

  it("shows only the available value", () => {
    expect(summary(64, null)).toBe("64 C");
    expect(summary(null, 2)).toBe("2 W");
  });

  it("returns null when neither value is known", () => {
    expect(summary(null, null)).toBeNull();
  });
});
