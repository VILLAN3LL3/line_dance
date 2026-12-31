import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { CopperKnobFallbackResults } from "../../../features/choreographies/views/CopperKnobFallbackResults";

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
const results = { visible: true, loading: false, error: false, dances: [dance], skipped: 0 };

describe("CopperKnobFallbackResults", () => {
  it("renders popular-style cards with add, source, and existing-collection actions", () => {
    render(
      <CopperKnobFallbackResults
        results={{
          ...results,
          dances: [
            dance,
            { ...dance, ref: "OTHER", title: "Existing", matches: [{ id: 7, name: "Saved" }] },
          ],
        }}
      />,
    );
    const cards = screen.getAllByRole("listitem");
    expect(cards[0]).toHaveClass("popular__card", "popular__card--not-in-collection");
    expect(within(cards[0]).getByRole("link", { name: "Add to collection" })).toHaveAttribute(
      "href",
      "/choreographies/new?copperknobRef=ABC123",
    );
    expect(within(cards[0]).getByRole("link", { name: "View on CopperKnob" })).toHaveAttribute(
      "href",
      dance.url,
    );
    expect(
      within(cards[1]).getByRole("link", { name: "View dance: Saved (ID 7)" }),
    ).toHaveAttribute("href", "/choreographies/7");
  });

  it("shows loading, errors, skipped results and empty states without hiding failures", () => {
    const { rerender } = render(
      <CopperKnobFallbackResults results={{ ...results, loading: true, dances: [] }} />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Searching");
    rerender(
      <CopperKnobFallbackResults results={{ ...results, error: true, dances: [], skipped: 1 }} />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("unavailable");
    expect(screen.getByRole("status")).toHaveTextContent("1 entries");
    expect(screen.queryByText("No dances found on CopperKnob.")).not.toBeInTheDocument();
    rerender(<CopperKnobFallbackResults results={{ ...results, dances: [] }} />);
    expect(screen.getByText("No dances found on CopperKnob.")).toBeInTheDocument();
  });
});
