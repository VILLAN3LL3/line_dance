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
      choreography_songs: [{ title: "Song", artist: "Artist" }, { title: "" }],
    });
  });

  it("preserves entered values and avoids guessing unsupported values", () => {
    const form = {
      ...empty,
      name: "My dance",
      count: 64,
      creation_year: 1999,
      authors: ["Existing"],
      choreography_songs: [{ title: "Existing song" }],
    };
    const result = applyCopperKnobDance(
      form,
      { ...dance, choreographer: "Jane - April 2022", wall: "2 or 4", level: "Custom" },
      [],
    );
    expect(result.name).toBe("My dance");
    expect(result.count).toBe(64);
    expect(result.wall_count).toBeUndefined();
    expect(result.level).toBe("");
    expect(result.authors).toEqual(["Existing"]);
    expect(result.creation_year).toBe(1999);
    expect(result.choreography_songs).toEqual(form.choreography_songs);
  });

  it("matches the first two level words before falling back to the first", () => {
    const levels = [{ name: "HIGH" }, { name: "HIGH INTERMEDIATE" }, { name: "INTERMEDIATE" }];
    expect(
      applyCopperKnobDance(empty, { ...dance, level: "  High   Intermediate Cha Cha" }, levels)
        .level,
    ).toBe("HIGH INTERMEDIATE");
    expect(applyCopperKnobDance(empty, { ...dance, level: "High Unknown" }, levels).level).toBe(
      "HIGH",
    );
    expect(
      applyCopperKnobDance(empty, { ...dance, level: "Intermediate Cha Cha" }, levels).level,
    ).toBe("INTERMEDIATE");
  });

  it("leaves unrecognized or existing levels unchanged", () => {
    const levels = [{ name: "HIGH INTERMEDIATE" }];
    expect(
      applyCopperKnobDance(empty, { ...dance, level: "Intermédiaire Confirmé Cha Cha" }, levels)
        .level,
    ).toBe("");
    expect(
      applyCopperKnobDance(
        { ...empty, level: "Existing" },
        { ...dance, level: "High Intermediate Cha Cha" },
        levels,
      ).level,
    ).toBe("Existing");
  });

  it("removes a trailing creation date without changing the choreographer name", () => {
    const result = applyCopperKnobDance(
      empty,
      { ...dance, choreographer: "GraceQueen (KOR) - December 2026" },
      [],
    );
    expect(result.authors).toEqual(["GraceQueen (KOR)"]);
    expect(result.creation_year).toBe(2026);
  });

  it.each(["Juin 2022", "Avril 2022", "Mai 2026", "Février 2022"])(
    "removes a French creation date: %s",
    (date) => {
      const result = applyCopperKnobDance(
        empty,
        { ...dance, choreographer: `Cheryl Rogers (USA) - ${date}` },
        [],
      );
      expect(result.authors).toEqual(["Cheryl Rogers (USA)"]);
      expect(result.creation_year).toBe(Number(date.slice(-4)));
    },
  );

  it("does not import ambiguous choreographer strings and keeps hyphenated names", () => {
    const ambiguous = applyCopperKnobDance(empty, { ...dance, choreographer: "Jane - 2026" }, []);
    expect(ambiguous.authors).toEqual([]);
    expect(ambiguous.creation_year).toBeUndefined();
    const hyphenated = applyCopperKnobDance(
      empty,
      { ...dance, choreographer: "Jean-Pierre (FR) - January 2020" },
      [],
    );
    expect(hyphenated.authors).toEqual(["Jean-Pierre (FR)"]);
  });

  it("imports a clearly separated list of choreographers and the creation year", () => {
    const result = applyCopperKnobDance(
      empty,
      {
        ...dance,
        choreographer:
          "Amy Glass Bailey (USA), Dustin Betts (USA), Jean-Pierre Madge (CH), José Miguel Belloque Vane (NL), Simon Ward (AUS) & Niels Poulsen (DK) - April 2022",
      },
      [],
    );
    expect(result.authors).toEqual([
      "Amy Glass Bailey (USA)",
      "Dustin Betts (USA)",
      "Jean-Pierre Madge (CH)",
      "José Miguel Belloque Vane (NL)",
      "Simon Ward (AUS)",
      "Niels Poulsen (DK)",
    ]);
    expect(result.creation_year).toBe(2022);
  });

  it.each([
    ["Mercy - Valntn", "Mercy", "Valntn"],
    ["Mercy - Valntn : (iTunes etc.)", "Mercy", "Valntn"],
    ["Mercy - Valntn: download - single", "Mercy", "Valntn"],
    [
      "Sweet Dreams (Are Made of This) - Eurythmics : (2005 Remaster)",
      "Sweet Dreams (Are Made of This)",
      "Eurythmics",
    ],
  ])("separates music: %s", (music, title, artist) => {
    const result = applyCopperKnobDance(empty, { ...dance, music }, []);
    expect(result.choreography_songs?.[0]).toMatchObject({ title, artist });
  });

  it("leaves ambiguous fields unchanged while importing independent fields", () => {
    const result = applyCopperKnobDance(
      empty,
      {
        ...dance,
        choreographer: "Jane, John - April 2022",
        count: "32 or 64",
        wall: null,
        level: null,
        music: "Song - Artist - another artist",
      },
      [],
    );
    expect(result).toMatchObject({
      name: "Example",
      creation_year: 2022,
      authors: [],
      choreography_songs: [],
    });
    expect(result.count).toBeUndefined();
    expect(result.wall_count).toBeUndefined();
  });

  it("does not import a music string without a clear title and artist", () => {
    const result = applyCopperKnobDance(empty, { ...dance, music: "Unknown" }, []);
    expect(result.choreography_songs).toEqual([]);
  });

  it("keeps the form usable when all optional metadata is missing", () => {
    const result = applyCopperKnobDance(
      empty,
      {
        ...dance,
        title: null,
        choreographer: null,
        count: null,
        wall: null,
        level: null,
        music: null,
      },
      [],
    );
    expect(result.name).toBe("");
    expect(result.authors).toEqual([]);
    expect(result.choreography_songs).toEqual([]);
    expect(result.copperknob_source_url).toBe(dance.url);
  });
});
