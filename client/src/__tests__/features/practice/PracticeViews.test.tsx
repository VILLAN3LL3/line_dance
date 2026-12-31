import { describe, expect, it, vi } from "vitest";

import { fireEvent, render, screen } from "@testing-library/react";

import { FlipCard } from "../../../shared/ui";
import { PracticeCardBack } from "../../../features/practice/views/PracticeCardBack";
import { PracticeHistoryDialog } from "../../../features/practice/views/PracticeHistoryDialog";
import { QuickLogPanel } from "../../../features/practice/views/QuickLogPanel";
import { createQuickLogState } from "../../../features/practice/model/quick-log";
import type { QuickLogViewModel } from "../../../features/practice/viewmodels/useQuickLogViewModel";
import type { PracticeLogEntry } from "../../../types";
import { makeDance, makeSummary } from "./testData";

describe("QuickLogPanel", () => {
  it("shows a chevron for the current open state", () => {
    const toggleOpen = vi.fn();
    const viewModel: QuickLogViewModel = {
      state: {
        form: createQuickLogState("2026-11-20"),
        maxDate: "2026-11-20",
        dances: [],
        stepOptions: [],
        hasLearnedDances: false,
        isSaving: false,
        savedMessage: null,
        error: null,
      },
      actions: {
        toggleOpen,
        setMode: vi.fn(),
        setStep: vi.fn(),
        selectShown: vi.fn(),
        clearSelection: vi.fn(),
        setQuery: vi.fn(),
        toggleDance: vi.fn(),
        setDate: vi.fn(),
        setConfidence: vi.fn(),
        setNote: vi.fn(),
        submit: vi.fn(),
      },
    };
    const { rerender } = render(<QuickLogPanel viewModel={viewModel} />);
    const toggle = screen.getByRole("button", { name: "Log practice" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle.querySelector("svg.lucide-chevron-down")).toHaveAttribute("aria-hidden", "true");
    fireEvent.click(toggle);
    expect(toggleOpen).toHaveBeenCalledOnce();

    rerender(
      <QuickLogPanel
        viewModel={{
          ...viewModel,
          state: { ...viewModel.state, form: { ...viewModel.state.form, open: true } },
        }}
      />,
    );
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle.querySelector("svg.lucide-chevron-up")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("No learned dances yet.")).toBeVisible();
    fireEvent.click(toggle);
    expect(toggleOpen).toHaveBeenCalledTimes(2);
  });
});

describe("FlipCard", () => {
  const renderCard = () =>
    render(
      <FlipCard
        label="Dance"
        front={
          <div>
            <p>Front side</p>
            <button>Front action</button>
            <button
              onClick={(event) => {
                event.stopPropagation();
              }}
            >
              Own handler
            </button>
          </div>
        }
        back={<p>Back side</p>}
      />,
    );
  const inner = (container: HTMLElement) =>
    container.querySelector<HTMLElement>(".flip-card-inner")!;
  const edge = (container: HTMLElement, side: "left" | "right") =>
    container.querySelector<HTMLElement>(`.flip-card-edge-${side}`)!;

  it("shows the front first and hides the back from assistive technology", () => {
    render(<FlipCard label="Dance" front={<p>Front side</p>} back={<p>Back side</p>} />);

    expect(screen.getByText("Front side").parentElement).not.toHaveAttribute("inert");
    const back = screen.getByText("Back side").parentElement;
    expect(back).toHaveAttribute("aria-hidden", "true");
    expect(back).toHaveAttribute("inert");
  });

  it("flips completely with a click on the card and back with another", () => {
    renderCard();

    fireEvent.click(screen.getByText("Front side"));
    expect(screen.getByText("Back side").parentElement).not.toHaveAttribute("inert");
    expect(screen.getByText("Front side").parentElement?.parentElement).toHaveAttribute("inert");

    fireEvent.click(screen.getByText("Back side"));
    expect(screen.getByText("Back side").parentElement).toHaveAttribute("inert");
  });

  it("does not flip for clicks on controls or on elements that handle the click themselves", () => {
    renderCard();

    fireEvent.click(screen.getByRole("button", { name: "Front action" }));
    fireEvent.click(screen.getByRole("button", { name: "Own handler" }));

    expect(screen.getByText("Back side").parentElement).toHaveAttribute("inert");
  });

  it("does not flip while text is selected", () => {
    renderCard();
    vi.spyOn(window, "getSelection").mockReturnValue({ toString: () => "Front" } as Selection);

    fireEvent.click(screen.getByText("Front side"));

    expect(screen.getByText("Back side").parentElement).toHaveAttribute("inert");
    vi.restoreAllMocks();
  });

  it("tilts towards the edge the pointer rests on and straightens again", () => {
    const { container } = renderCard();
    expect(inner(container).style.transform).toBe("rotateY(0deg)");

    fireEvent.mouseEnter(edge(container, "left"));
    expect(inner(container).style.transform).toBe("rotateY(14deg)");
    fireEvent.mouseLeave(edge(container, "left"));
    fireEvent.mouseEnter(edge(container, "right"));
    expect(inner(container).style.transform).toBe("rotateY(-14deg)");
    fireEvent.mouseLeave(edge(container, "right"));
    expect(inner(container).style.transform).toBe("rotateY(0deg)");
  });

  it("flips in the direction of the tilt when the edge is clicked", () => {
    const { container } = renderCard();

    fireEvent.mouseEnter(edge(container, "right"));
    fireEvent.click(edge(container, "right"));
    expect(inner(container).style.transform).toBe("rotateY(-194deg)");

    fireEvent.mouseLeave(edge(container, "right"));
    fireEvent.mouseEnter(edge(container, "left"));
    fireEvent.click(edge(container, "left"));
    expect(inner(container).style.transform).toBe("rotateY(14deg)");
  });

  it("can be flipped with the keyboard control", () => {
    renderCard();

    fireEvent.click(screen.getByRole("button", { name: "Show back of Dance" }));
    expect(screen.getByRole("button", { name: "Show front of Dance" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.queryByRole("button", { name: "Front action" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Show front of Dance" }));
    expect(screen.getByRole("button", { name: "Front action" })).toBeInTheDocument();
  });
});

describe("PracticeCardBack", () => {
  const dance = makeDance(1, "Cowboy Boogie", {
    choreography_information: [
      { category: "Tag", description: "after wall 2" },
      { category: "Restart", description: "wall 4" },
    ],
    choreography_songs: [
      { id: 10, title: "Song A", artist: "Artist", is_favorite: true, is_ai_music: false },
      { id: 11, title: "Song B", artist: "Artist", is_favorite: false, is_ai_music: false },
    ],
  });
  const summary = makeSummary(1, {
    last_practiced_on: "2026-11-10",
    last_note: "watch the turn",
    practice_count: 3,
    next_due_on: "2026-11-24",
    days_overdue: 0,
  });

  it("shows a linked CopperKnob flag when the dance has a source", () => {
    const url = "https://www.copperknob.co.uk/stepsheets/ABC123/example";
    const { rerender } = render(
      <PracticeCardBack
        choreography={{ ...dance, copperknob_source_url: url }}
        summary={summary}
        isSaving={false}
        onPractice={vi.fn()}
        onShowHistory={vi.fn()}
      />,
    );
    const link = screen.getByRole("link", { name: "Data from CopperKnob" });
    expect(link).toHaveAttribute("href", url);
    expect(link).toHaveAttribute("title", "Data from CopperKnob");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");

    rerender(
      <PracticeCardBack
        choreography={dance}
        summary={summary}
        isSaving={false}
        onPractice={vi.fn()}
        onShowHistory={vi.fn()}
      />,
    );
    expect(screen.queryByRole("link", { name: "Data from CopperKnob" })).toBeNull();
  });

  it("shows the music, restarts and tags, and the practice record", () => {
    render(
      <PracticeCardBack
        choreography={dance}
        summary={summary}
        isSaving={false}
        onPractice={vi.fn()}
        onShowHistory={vi.fn()}
      />,
    );

    expect(screen.getByText("Music:").parentElement).toHaveTextContent("Artist - Song A");
    const aids = screen.getByRole("list", { name: "Restarts and tags" });
    expect(aids.textContent).toMatch(/Restart:.*wall 4.*Tag:.*after wall 2/);
    expect(screen.getByText("2026-11-10")).toBeInTheDocument();
    expect(screen.getByText("3 times")).toBeInTheDocument();
    expect(screen.getAllByText("Due today").length).toBeGreaterThan(0);
    expect(screen.getByText("“watch the turn”")).toBeInTheDocument();
  });

  it("reports the practice with date, note and song", () => {
    const onPractice = vi.fn();
    render(
      <PracticeCardBack
        choreography={dance}
        summary={summary}
        isSaving={false}
        onPractice={onPractice}
        onShowHistory={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText("Practiced on"), { target: { value: "2026-11-20" } });
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "restart tricky" } });
    fireEvent.change(screen.getByLabelText("Song"), { target: { value: "11" } });
    fireEvent.click(screen.getByRole("button", { name: /Forgotten/ }));

    expect(onPractice).toHaveBeenCalledWith({
      practicedOn: "2026-11-20",
      confidence: "forgotten",
      note: "restart tricky",
      songId: 11,
    });
    fireEvent.click(screen.getByRole("button", { name: /Sure/ }));
    expect(onPractice).toHaveBeenLastCalledWith(expect.objectContaining({ confidence: "sure" }));
    fireEvent.click(screen.getByRole("button", { name: /Unsure/ }));
    expect(onPractice).toHaveBeenLastCalledWith({
      practicedOn: "2026-11-20",
      confidence: "unsure",
      note: "restart tricky",
      songId: 11,
    });
  });

  it("only offers a song choice for several songs and disables the buttons while saving", () => {
    render(
      <PracticeCardBack
        choreography={makeDance(2, "Solo", { choreography_songs: [] })}
        summary={makeSummary(2)}
        isSaving
        onPractice={vi.fn()}
        onShowHistory={vi.fn()}
      />,
    );
    expect(screen.queryByLabelText("Song")).toBeNull();
    expect(screen.getByText("No song")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Sure/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Unsure/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Forgotten/ })).toBeDisabled();
  });

  it("asks to show the practice history of the dance", () => {
    const onShowHistory = vi.fn();
    render(
      <PracticeCardBack
        choreography={dance}
        summary={summary}
        isSaving={false}
        onPractice={vi.fn()}
        onShowHistory={onShowHistory}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Show practice history of Cowboy Boogie" }));

    expect(onShowHistory).toHaveBeenCalledWith(dance);
  });
});

describe("PracticeHistoryDialog", () => {
  const entry = (id: number, overrides: Partial<PracticeLogEntry>): PracticeLogEntry => ({
    id,
    choreography_id: 1,
    choreography_name: "Cowboy Boogie",
    practiced_on: "2026-11-20",
    confidence: "sure",
    note: null,
    song_id: null,
    song_title: null,
    step: null,
    ...overrides,
  });
  const history = {
    entries: [
      entry(3, { practiced_on: "2026-11-20", confidence: "forgotten", note: "lost the turn" }),
      entry(2, { practiced_on: "2026-11-10", song_title: "Song A" }),
      entry(1, { practiced_on: "2026-11-01", step: 3 }),
    ],
    isLoading: false,
    hasMore: false,
    isLoadingMore: false,
    error: null,
  };

  it("lists the entries in the given order with their details", () => {
    render(
      <PracticeHistoryDialog
        danceName="Cowboy Boogie"
        history={history}
        onLoadMore={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByRole("dialog", { name: "Practice history: Cowboy Boogie" })).toBeVisible();
    const items = screen.getAllByRole("listitem").map((item) => item.textContent);
    expect(items[0]).toMatch(/2026-11-20.*Forgotten.*lost the turn/);
    expect(items[1]).toMatch(/2026-11-10.*Sure.*Song A/);
    expect(items[2]).toMatch(/2026-11-01.*set to step 3/);
  });

  it("closes with the button and with Escape", () => {
    const onClose = vi.fn();
    render(
      <PracticeHistoryDialog
        danceName="Cowboy Boogie"
        history={history}
        onLoadMore={vi.fn()}
        onClose={onClose}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("shows loading, empty and error states and loads more entries", () => {
    const onLoadMore = vi.fn();
    const { rerender } = render(
      <PracticeHistoryDialog
        danceName="Dance"
        history={{ ...history, entries: [], isLoading: true }}
        onLoadMore={onLoadMore}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText("Loading the practice history...")).toBeInTheDocument();

    rerender(
      <PracticeHistoryDialog
        danceName="Dance"
        history={{ ...history, entries: [] }}
        onLoadMore={onLoadMore}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText("Nothing logged for this dance yet.")).toBeInTheDocument();

    rerender(
      <PracticeHistoryDialog
        danceName="Dance"
        history={{ ...history, entries: [], error: "Failed to load the practice history" }}
        onLoadMore={onLoadMore}
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByText("Failed to load the practice history")).toBeInTheDocument();
    expect(screen.queryByText("Nothing logged for this dance yet.")).toBeNull();

    rerender(
      <PracticeHistoryDialog
        danceName="Dance"
        history={{ ...history, hasMore: true }}
        onLoadMore={onLoadMore}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Load more" }));
    expect(onLoadMore).toHaveBeenCalledTimes(1);
  });
});
