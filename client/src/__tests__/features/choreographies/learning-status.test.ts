import { describe, expect, it } from "vitest";

import {
  describeLearningStatus,
  getLearningStatusOption,
} from "../../../features/choreographies/model/learning-status";

describe("learning status model", () => {
  it("maps each status to its label", () => {
    expect(getLearningStatusOption("wishlist")).toMatchObject({ label: "Wishlist" });
    expect(getLearningStatusOption("learned")).toMatchObject({ label: "Learned" });
    expect(getLearningStatusOption(null)).toBeNull();
  });

  it("describes the status with its date when one exists", () => {
    expect(describeLearningStatus("learned", "2026-11-24")).toBe("Learned since 2026-11-24");
    expect(describeLearningStatus("wishlist", null)).toBe("Wishlist");
  });
});
