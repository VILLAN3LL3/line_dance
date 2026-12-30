import { describe, expect, it } from "vitest";

import { applyCopperKnobDance } from "../../../features/choreographies/model/copperknob";
import type { ChoreographyFormData, CopperKnobDance } from "../../../types";

const dance: CopperKnobDance = {
  ref: "ABC123",
  title: "Example",
  choreographer: "Jane",
  count: "32",
  wall: "4",
  level: "beginner",
  music: "Song - Artist",
  url: "https://www.copperknob.co.uk/stepsheets/ABC123/example",
};
const empty: ChoreographyFormData = {
  name: "",
  level: "",
  authors: [],
  tags: [],
  step_figures: [],
  choreography_songs: [],
};

describe("CopperKnob import", () => {
  it("fills empty fields and retains the source link", () => {
    const result = applyCopperKnobDance(empty, dance, [{ name: "Beginner" }]);
    expect(result).toMatchObject({
      name: "Example",
      level: "Beginner",
      count: 32,
      wall_count: 4,
      step_sheet_link: dance.url,
      copperknob_source_url: dance.url,
      authors: ["Jane"],
      choreography_songs: [{ title: "Song - Artist" }, { title: "" }],
    });
  });

  it("preserves entered values and avoids guessing unsupported values", () => {
    const form = {
      ...empty,
      name: "My dance",
      count: 64,
      authors: ["Existing"],
      choreography_songs: [{ title: "Existing song" }],
    };
    const result = applyCopperKnobDance(form, { ...dance, wall: "2 or 4", level: "Custom" }, []);
    expect(result.name).toBe("My dance");
    expect(result.count).toBe(64);
    expect(result.wall_count).toBeUndefined();
    expect(result.level).toBe("");
    expect(result.authors).toEqual(["Existing"]);
    expect(result.choreography_songs).toEqual(form.choreography_songs);
  });
});
