import { beforeEach, describe, expect, it, vi } from "vitest";

import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import {
  deleteChoreography,
  deleteChoreographyLearningStatus,
  fetchCopperKnobPopular,
  fetchCopperKnobStatus,
  searchChoreographies,
  setChoreographyLearningStatus,
} from "../../../features/choreographies/api";
import {
  deletePracticeEntry,
  fetchPracticeLog,
  fetchPracticeIntervals,
  fetchPracticeSettings,
  fetchPracticeSuggestions,
  logPractice,
  savePracticeSettings,
  setPracticeBaseline,
} from "../../../features/practice/api";
import { fetchRepertoireStatistics } from "../../../features/statistics/api";
import PersonalPage from "../../../features/personal/views/PersonalPage";
import { statistics } from "../statistics/testData";
import { renderWithQueryClient as render } from "../../helpers/renderWithQueryClient";

import type { Choreography, LearningStatus } from "../../../types";

vi.mock("../../../features/choreographies/api", () => ({
  searchChoreographies: vi.fn(),
  deleteChoreography: vi.fn(),
  setChoreographyLearningStatus: vi.fn().mockResolvedValue(undefined),
  deleteChoreographyLearningStatus: vi.fn().mockResolvedValue(undefined),
  deleteChoreographyRating: vi.fn().mockResolvedValue(undefined),
  setChoreographyRating: vi.fn().mockResolvedValue(undefined),
  fetchCopperKnobStatus: vi.fn(),
  fetchCopperKnobPopular: vi.fn(),
}));
vi.mock("../../../features/statistics/api", () => ({ fetchRepertoireStatistics: vi.fn() }));
vi.mock("../../../features/practice/api", () => ({
  fetchPracticeSuggestions: vi.fn(),
  fetchPracticeIntervals: vi.fn(),
  fetchPracticeSettings: vi.fn(),
  savePracticeSettings: vi.fn(),
  setPracticeBaseline: vi.fn(),
  fetchPracticeLog: vi.fn(),
  logPractice: vi.fn(),
  deletePracticeEntry: vi.fn(),
}));
vi.mock("../../../features/metadata/api", () => ({
  getCountryCodes: vi.fn().mockResolvedValue({}),
  getLevels: vi.fn().mockResolvedValue([
    { id: 1, name: "Beginner", value: 30 },
    { id: 2, name: "Improver", value: 70 },
  ]),
}));

function makeChoreography(
  id: number,
  name: string,
  learning_status: LearningStatus,
  learning_status_date: string | null = null,
): Choreography {
  return {
    id,
    name,
    level: "Beginner",
    official_level: "Beginner",
    personal_level: null,
    authors: [],
    tags: [],
    step_figures: [],
    rating: null,
    learning_status,
    learning_status_date,
    choreography_songs: [],
    created_at: "2024-01-01T00:00:00.000Z",
    updated_at: "2024-01-01T00:00:00.000Z",
  };
}

const page = (data: Choreography[]) => ({
  data,
  pagination: { page: 1, limit: data.length, total: data.length, totalPages: 1 },
});

function mockLists(wishlist: Choreography[], learned: Choreography[]) {
  vi.mocked(searchChoreographies).mockImplementation(async (filters) =>
    page(filters.learning_status === "wishlist" ? wishlist : learned),
  );
}

function renderSection(section: string) {
  return render(
    <MemoryRouter initialEntries={[`/personal/${section}`]}>
      <Routes>
        <Route path="/personal/:section" element={<PersonalPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("PersonalPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchCopperKnobStatus).mockResolvedValue({ enabled: false });
    vi.mocked(fetchCopperKnobPopular).mockResolvedValue({ data: [], skipped: 0 });
    vi.mocked(deleteChoreography).mockResolvedValue({ message: "Deleted" });
    vi.mocked(fetchPracticeSuggestions).mockResolvedValue([]);
    vi.mocked(fetchPracticeSettings).mockResolvedValue({ min_level_value: 0 });
    vi.mocked(savePracticeSettings).mockImplementation(async (settings) => settings);
    vi.mocked(fetchPracticeLog).mockResolvedValue({ data: [], total: 0 });
    vi.mocked(fetchRepertoireStatistics).mockResolvedValue(statistics);
    vi.mocked(fetchPracticeIntervals).mockResolvedValue([
      { name: "Beginner", max_level_value: 40, interval_days: [1, 3, 7, 14, 30, 60, 182] },
      { name: "Advanced", max_level_value: null, interval_days: [1, 1, 3, 5, 10, 20, 182] },
    ]);
    vi.mocked(setPracticeBaseline).mockResolvedValue({ updated: 2, step: 5 });
    vi.mocked(logPractice).mockResolvedValue({ logged: 1, practiced_on: "2026-11-24" });
    vi.mocked(deletePracticeEntry).mockResolvedValue({ message: "ok" });
  });

  it("shows the wishlist with its count and requests each list by its status", async () => {
    mockLists([makeChoreography(1, "Wished Dance", "wishlist")], []);
    renderSection("wishlist");

    expect(await screen.findByText("Wished Dance")).toBeInTheDocument();
    expect(searchChoreographies).toHaveBeenCalledWith({ learning_status: "wishlist" });
    expect(searchChoreographies).toHaveBeenCalledWith({ learning_status: "learned" });
    expect(await screen.findByRole("heading", { name: "Wishlist (1)" })).toBeInTheDocument();
  });

  it("opens the editor of a dance in a new tab", async () => {
    mockLists([makeChoreography(1, "Wished Dance", "wishlist")], []);
    const openSpy = vi.spyOn(globalThis, "open").mockReturnValue(null);
    renderSection("wishlist");

    fireEvent.click(await screen.findByRole("link", { name: "Edit" }));

    expect(openSpy).toHaveBeenCalledWith("/choreographies/1/edit", "_blank", "noopener,noreferrer");
    openSpy.mockRestore();
  });

  it.each(["wishlist", "learned"] as const)(
    "deletes a choreography from %s after confirmation and refreshes the list",
    async (status) => {
      let dances = [makeChoreography(1, "Dance", status)];
      vi.mocked(searchChoreographies).mockImplementation(async (filters) =>
        page(filters.learning_status === status ? dances : []),
      );
      vi.mocked(deleteChoreography).mockImplementation(async () => {
        dances = [];
        return { message: "Deleted" };
      });
      const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
      renderSection(status);

      fireEvent.click(await screen.findByRole("button", { name: "Delete choreography" }));

      await waitFor(() => expect(deleteChoreography).toHaveBeenCalledWith(1));
      await waitFor(() => expect(screen.queryByText("Dance")).not.toBeInTheDocument());
      expect(confirmSpy).toHaveBeenCalledWith("Are you sure you want to delete this choreography?");
      confirmSpy.mockRestore();
    },
  );

  it("does not delete when confirmation is cancelled", async () => {
    mockLists([makeChoreography(1, "Dance", "wishlist")], []);
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    renderSection("wishlist");

    fireEvent.click(await screen.findByRole("button", { name: "Delete choreography" }));

    expect(deleteChoreography).not.toHaveBeenCalled();
    expect(screen.getByText("Dance")).toBeInTheDocument();
    confirmSpy.mockRestore();
  });

  it("shows a deletion error and keeps the dance", async () => {
    mockLists([makeChoreography(1, "Dance", "wishlist")], []);
    vi.mocked(deleteChoreography).mockRejectedValueOnce(new Error("offline"));
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    renderSection("wishlist");

    fireEvent.click(await screen.findByRole("button", { name: "Delete choreography" }));

    expect(await screen.findByText("Failed to delete choreography")).toBeInTheDocument();
    expect(screen.getByText("Dance")).toBeInTheDocument();
    confirmSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it("redirects an unknown section to the dashboard", async () => {
    mockLists([], []);
    renderSection("unknown");

    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  });

  it("shows the learned dances in their own section", async () => {
    mockLists(
      [makeChoreography(1, "Wished Dance", "wishlist")],
      [makeChoreography(2, "Known Dance", "learned", "2026-11-24")],
    );
    renderSection("learned");

    expect(await screen.findByText("Known Dance")).toBeInTheDocument();
    expect(screen.queryByText("Wished Dance")).toBeNull();
    expect(screen.getByText("Learned since 2026-11-24")).toBeInTheDocument();
  });

  it("explains an empty list", async () => {
    mockLists([], []);
    const { unmount } = renderSection("wishlist");
    expect(await screen.findByText(/Your wishlist is empty/)).toBeInTheDocument();
    unmount();

    renderSection("learned");
    expect(await screen.findByText(/No learned dances yet/)).toBeInTheDocument();
  });

  it("moves a dance out of the wishlist after its status changed", async () => {
    let wishlist = [makeChoreography(1, "Wished Dance", "wishlist")];
    let learned: Choreography[] = [];
    vi.mocked(searchChoreographies).mockImplementation(async (filters) =>
      page(filters.learning_status === "wishlist" ? wishlist : learned),
    );
    vi.mocked(setChoreographyLearningStatus).mockImplementation(async (id, status) => {
      wishlist = [];
      learned = [makeChoreography(id, "Wished Dance", status, "2026-11-24")];
      return { choreography_id: id, status, status_date: "2026-11-24" };
    });
    renderSection("wishlist");
    await screen.findByText("Wished Dance");

    fireEvent.click(screen.getByRole("button", { name: /Learning status: Wishlist/ }));
    fireEvent.click(screen.getByRole("button", { name: "Learned" }));

    await waitFor(() => {
      expect(screen.getByText(/Your wishlist is empty/)).toBeInTheDocument();
    });
    expect(setChoreographyLearningStatus).toHaveBeenCalledWith(1, "learned");
    expect(screen.getByRole("heading", { name: "Wishlist (0)" })).toBeInTheDocument();
  });

  it("refreshes the practice suggestions when a dance is marked as learned", async () => {
    let wishlist = [makeChoreography(1, "Wished Dance", "wishlist")];
    vi.mocked(searchChoreographies).mockImplementation(async (filters) =>
      page(filters.learning_status === "wishlist" ? wishlist : []),
    );
    vi.mocked(setChoreographyLearningStatus).mockImplementation(async (id, status) => {
      wishlist = [];
      return { choreography_id: id, status, status_date: "2026-11-25" };
    });
    renderSection("wishlist");
    await screen.findByText("Wished Dance");
    await waitFor(() => expect(fetchPracticeSuggestions).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: /Learning status: Wishlist/ }));
    fireEvent.click(screen.getByRole("button", { name: "Learned" }));

    await waitFor(() => expect(fetchPracticeSuggestions).toHaveBeenCalledTimes(2));
  });

  it('removes a dance from its list with the "No status" option', async () => {
    let wishlist = [makeChoreography(1, "Wished Dance", "wishlist")];
    vi.mocked(searchChoreographies).mockImplementation(async (filters) =>
      page(filters.learning_status === "wishlist" ? wishlist : []),
    );
    vi.mocked(deleteChoreographyLearningStatus).mockImplementation(async () => {
      wishlist = [];
      return { message: "Learning status removed" };
    });
    renderSection("wishlist");
    await screen.findByText("Wished Dance");

    fireEvent.click(screen.getByRole("button", { name: /Learning status: Wishlist/ }));
    fireEvent.click(screen.getByRole("button", { name: "No status" }));

    await waitFor(() => {
      expect(screen.getByText(/Your wishlist is empty/)).toBeInTheDocument();
    });
    expect(deleteChoreographyLearningStatus).toHaveBeenCalledWith(1);
  });

  it("shows an error when the list cannot be loaded", async () => {
    vi.mocked(searchChoreographies).mockRejectedValue(new Error("offline"));
    renderSection("wishlist");

    expect(await screen.findByText("Failed to load your dances")).toBeInTheDocument();
  });

  const summaryOf = (id: number) => ({
    choreography_id: id,
    level_value: 30,
    last_practiced_on: null,
    last_note: null,
    practice_count: 0,
    next_due_on: null,
    is_due: true,
    days_overdue: null,
  });

  describe("practice", () => {
    const summary = (id: number, overrides = {}) => ({
      choreography_id: id,
      level_value: 30,
      last_practiced_on: null,
      last_note: null,
      practice_count: 0,
      next_due_on: null,
      is_due: true,
      days_overdue: null,
      ...overrides,
    });

    it("shows the due dances as flip cards and counts them in the tab", async () => {
      mockLists(
        [],
        [
          makeChoreography(2, "Known Dance", "learned"),
          makeChoreography(3, "Later Dance", "learned"),
        ],
      );
      vi.mocked(fetchPracticeSuggestions).mockResolvedValue([
        summary(2),
        summary(3, { is_due: false, next_due_on: "2999-01-01", practice_count: 2 }),
      ]);
      renderSection("practice");

      expect(await screen.findByText("Time to practice (1)")).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Practice (1)" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Show back of Known Dance" })).toBeInTheDocument();
      expect(screen.queryByText("Later Dance")).toBeNull();

      expect(screen.getByRole("heading", { name: "Due now (1)" })).toBeInTheDocument();
      const toggle = screen.getByRole("button", { name: /Show dances not due yet \(1\)/ });
      expect(toggle).toHaveAttribute("aria-expanded", "false");
      expect(toggle.querySelector("svg.lucide-chevron-down")).toBeInTheDocument();
      fireEvent.click(toggle);
      expect(toggle).toHaveAttribute("aria-expanded", "true");
      expect(toggle.querySelector("svg.lucide-chevron-up")).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Due 2999-01-01 (1)" })).toBeInTheDocument();
      expect(
        await screen.findByRole("button", { name: "Show back of Later Dance" }),
      ).toBeInTheDocument();
      fireEvent.click(toggle);
      expect(toggle).toHaveAttribute("aria-expanded", "false");
      expect(toggle.querySelector("svg.lucide-chevron-down")).toBeInTheDocument();
      expect(screen.queryByText("Later Dance")).toBeNull();
    });

    it("saves the minimum level chosen next to the search field", async () => {
      mockLists([], [makeChoreography(2, "Known Dance", "learned")]);
      vi.mocked(fetchPracticeSuggestions).mockResolvedValue([summary(2)]);
      renderSection("practice");

      const select = await screen.findByLabelText("Minimum level");
      await screen.findByRole("option", { name: "Improver and above" });
      expect(select.closest(".personal-toolbar")).toContainElement(
        screen.getByLabelText("Search dances by name"),
      );
      fireEvent.change(select, { target: { value: "70" } });

      await waitFor(() =>
        expect(savePracticeSettings).toHaveBeenCalledWith({ min_level_value: 70 }),
      );
    });

    it("offers the minimum level only in the practice section", async () => {
      mockLists([makeChoreography(1, "Wished", "wishlist")], []);
      renderSection("wishlist");

      await screen.findByText("Wished");
      expect(screen.queryByLabelText("Minimum level")).toBeNull();
    });

    it("opens editors and deletes from practice cards without flipping them", async () => {
      let dances = [
        makeChoreography(2, "Known Dance", "learned"),
        makeChoreography(3, "Later Dance", "learned"),
      ];
      vi.mocked(searchChoreographies).mockImplementation(async (filters) =>
        page(filters.learning_status === "learned" ? dances : []),
      );
      vi.mocked(fetchPracticeSuggestions).mockResolvedValue([
        summary(2),
        summary(3, { is_due: false, next_due_on: "2999-01-01", practice_count: 2 }),
      ]);
      vi.mocked(deleteChoreography).mockImplementation(async (id) => {
        dances = dances.filter((dance) => dance.id !== id);
        return { message: "Deleted" };
      });
      const openSpy = vi.spyOn(globalThis, "open").mockReturnValue(null);
      const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
      renderSection("practice");

      const due = await screen.findByRole("region", { name: "Due now" });
      fireEvent.click(within(due).getByRole("link", { name: "Edit" }));
      expect(openSpy).toHaveBeenCalledWith(
        "/choreographies/2/edit",
        "_blank",
        "noopener,noreferrer",
      );
      expect(within(due).getByRole("button", { name: "Show back of Known Dance" })).toHaveAttribute(
        "aria-pressed",
        "false",
      );

      fireEvent.click(screen.getByRole("button", { name: /Show dances not due yet/ }));
      const later = screen.getByRole("region", { name: "Due 2999-01-01" });
      fireEvent.click(within(later).getByRole("link", { name: "Edit" }));
      expect(openSpy).toHaveBeenLastCalledWith(
        "/choreographies/3/edit",
        "_blank",
        "noopener,noreferrer",
      );
      fireEvent.click(within(later).getByRole("button", { name: "Delete choreography" }));
      expect(deleteChoreography).not.toHaveBeenCalled();
      expect(
        within(later).getByRole("button", { name: "Show back of Later Dance" }),
      ).toHaveAttribute("aria-pressed", "false");

      confirmSpy.mockReturnValue(true);
      fireEvent.click(within(due).getByRole("button", { name: "Delete choreography" }));
      await waitFor(() => expect(deleteChoreography).toHaveBeenCalledWith(2));
      await waitFor(() =>
        expect(screen.queryByRole("button", { name: "Show back of Known Dance" })).toBeNull(),
      );
      expect(screen.getByRole("heading", { name: "Practice (0)" })).toBeInTheDocument();
      openSpy.mockRestore();
      confirmSpy.mockRestore();
    });

    it("shows an error when deleting a practice card fails", async () => {
      mockLists([], [makeChoreography(2, "Known Dance", "learned")]);
      vi.mocked(fetchPracticeSuggestions).mockResolvedValue([summary(2)]);
      vi.mocked(deleteChoreography).mockRejectedValueOnce(new Error("offline"));
      const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
      const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      renderSection("practice");

      fireEvent.click(await screen.findByRole("button", { name: "Delete choreography" }));

      expect(await screen.findByText("Failed to delete choreography")).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Show back of Known Dance" })).toBeInTheDocument();
      confirmSpy.mockRestore();
      errorSpy.mockRestore();
    });

    it("groups the dances by their due date", async () => {
      mockLists(
        [],
        [
          makeChoreography(2, "Dance A", "learned"),
          makeChoreography(3, "Dance B", "learned"),
          makeChoreography(4, "Dance C", "learned"),
          makeChoreography(5, "Dance D", "learned"),
        ],
      );
      vi.mocked(fetchPracticeSuggestions).mockResolvedValue([
        summary(2, { next_due_on: "2026-11-20", days_overdue: 5, practice_count: 1 }),
        summary(3, { next_due_on: "2026-11-20", days_overdue: 5, practice_count: 1 }),
        summary(4, { next_due_on: "2026-11-24", days_overdue: 1, practice_count: 1 }),
        summary(5, { next_due_on: "2999-02-01", is_due: false, practice_count: 1 }),
      ]);
      renderSection("practice");

      const headings = (await screen.findAllByRole("heading", { level: 4 })).map(
        (heading) => heading.textContent,
      );
      expect(headings).toEqual(["Overdue since 2026-11-20 (2)", "Overdue since 2026-11-24 (1)"]);
      const group = screen.getByRole("region", { name: "Overdue since 2026-11-20" });
      expect(within(group).getAllByRole("button", { name: /Show back of/ })).toHaveLength(2);

      fireEvent.click(screen.getByRole("button", { name: /Show dances not due yet \(1\)/ }));
      expect(screen.getByRole("heading", { name: "Due 2999-02-01 (1)" })).toBeInTheDocument();
    });

    it("logs a practice from the back of a card", async () => {
      mockLists([], [makeChoreography(2, "Known Dance", "learned")]);
      vi.mocked(fetchPracticeSuggestions).mockResolvedValue([summary(2)]);
      renderSection("practice");

      fireEvent.click(await screen.findByRole("button", { name: "Show back of Known Dance" }));
      fireEvent.change(screen.getByLabelText("Practiced on"), { target: { value: "2026-11-20" } });
      fireEvent.click(screen.getByRole("button", { name: /Forgotten/ }));

      await waitFor(() => {
        expect(logPractice).toHaveBeenCalledWith({
          choreography_ids: [2],
          practiced_on: "2026-11-20",
          confidence: "forgotten",
        });
      });
    });

    it("logs several dances at once with the quick capture", async () => {
      mockLists(
        [],
        [
          makeChoreography(2, "Known Dance", "learned"),
          makeChoreography(3, "Other Dance", "learned"),
        ],
      );
      vi.mocked(fetchPracticeSuggestions).mockResolvedValue([summary(2), summary(3)]);
      vi.mocked(logPractice).mockResolvedValue({ logged: 2, practiced_on: "2026-11-20" });
      renderSection("practice");
      await screen.findByText(/Time to practice/);

      fireEvent.click(screen.getByRole("button", { name: /Log practice/ }));
      fireEvent.click(screen.getByRole("checkbox", { name: "Known Dance" }));
      fireEvent.click(screen.getByRole("checkbox", { name: "Other Dance" }));
      fireEvent.change(
        screen.getByLabelText("Practiced on", { selector: "#practice-quick-log-date" }),
        {
          target: { value: "2026-11-20" },
        },
      );
      fireEvent.click(screen.getByRole("button", { name: "Log 2 dances" }));

      await waitFor(() => {
        expect(logPractice).toHaveBeenCalledWith({
          choreography_ids: [2, 3],
          practiced_on: "2026-11-20",
          confidence: "sure",
        });
      });
      expect(await screen.findByText("Logged 2 dances")).toBeInTheDocument();
    });

    it("puts several learned dances on an interval step once", async () => {
      mockLists(
        [],
        [
          makeChoreography(2, "Known Dance", "learned"),
          makeChoreography(3, "Other Dance", "learned"),
        ],
      );
      vi.mocked(fetchPracticeSuggestions).mockResolvedValue([summary(2), summary(3)]);
      renderSection("practice");
      await screen.findByText(/Time to practice/);

      fireEvent.click(screen.getByRole("button", { name: /Log practice/ }));
      fireEvent.click(screen.getByRole("radio", { name: /Set an interval step/ }));
      expect(
        screen.queryByLabelText("Practiced on", { selector: "#practice-quick-log-date" }),
      ).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "Select all shown (2)" }));
      await screen.findByRole("option", { name: "Step 5 · due again after 10–30 days" });
      fireEvent.change(screen.getByLabelText("Interval step"), { target: { value: "5" } });
      fireEvent.click(screen.getByRole("button", { name: "Set step for 2 dances" }));

      await waitFor(() => {
        expect(setPracticeBaseline).toHaveBeenCalledWith({
          choreography_ids: [2, 3],
          step: 5,
        });
      });
      expect(logPractice).not.toHaveBeenCalled();
      expect(await screen.findByText("Set 2 dances to step 5")).toBeInTheDocument();
    });

    it("explains an empty practice box", async () => {
      mockLists([], []);
      renderSection("practice");

      expect(await screen.findByText(/No learned dances yet/)).toBeInTheDocument();
    });

    it("lists the practice log by day and deletes an entry", async () => {
      mockLists([], []);
      vi.mocked(fetchPracticeLog).mockResolvedValue({
        total: 1,
        data: [
          {
            id: 7,
            choreography_id: 2,
            choreography_name: "Known Dance",
            practiced_on: "2026-11-20",
            confidence: "forgotten",
            note: "turn",
            song_id: null,
            song_title: null,
            step: null,
          },
        ],
      });
      renderSection("log");

      expect(await screen.findByText("2026-11-20")).toBeInTheDocument();
      expect(screen.getByText("Known Dance")).toBeInTheDocument();
      fireEvent.click(
        screen.getByRole("button", { name: "Delete practice of Known Dance on 2026-11-20" }),
      );
      await waitFor(() => expect(deletePracticeEntry).toHaveBeenCalledWith(7));
    });
  });

  describe("search", () => {
    it("filters the lists by dance name and explains when nothing matches", async () => {
      mockLists(
        [
          makeChoreography(1, "Cowboy Boogie", "wishlist"),
          makeChoreography(2, "Waltz", "wishlist"),
        ],
        [],
      );
      renderSection("wishlist");
      await screen.findByText("Cowboy Boogie");

      const search = screen.getByRole("searchbox", { name: "Search dances by name" });
      fireEvent.change(search, { target: { value: "BOOGIE" } });
      expect(screen.getByText("Cowboy Boogie")).toBeInTheDocument();
      expect(screen.queryByText("Waltz")).toBeNull();
      expect(screen.getByRole("heading", { name: "Wishlist (2)" })).toBeInTheDocument();

      fireEvent.change(search, { target: { value: "xyz" } });
      expect(screen.getByText("No dance matches your search.")).toBeInTheDocument();

      fireEvent.change(search, { target: { value: "" } });
      expect(screen.getByText("Waltz")).toBeInTheDocument();
    });

    it("filters the practice cards, including dances that are not due yet", async () => {
      mockLists(
        [],
        [
          makeChoreography(2, "Cowboy Boogie", "learned"),
          makeChoreography(3, "Cowgirl Waltz", "learned"),
          makeChoreography(4, "Other", "learned"),
        ],
      );
      vi.mocked(fetchPracticeSuggestions).mockResolvedValue([
        { ...summaryOf(2) },
        { ...summaryOf(3), is_due: false, next_due_on: "2999-01-01", practice_count: 1 },
        { ...summaryOf(4) },
      ]);
      renderSection("practice");
      await screen.findByText("Time to practice (2)");

      fireEvent.change(screen.getByRole("searchbox"), { target: { value: "cow" } });

      expect(screen.getByText("Time to practice (1)")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Show back of Cowboy Boogie" }),
      ).toBeInTheDocument();
      expect(screen.getByText("Not due yet (1)")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Show back of Cowgirl Waltz" }),
      ).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Show back of Other" })).toBeNull();

      fireEvent.change(screen.getByRole("searchbox"), { target: { value: "xyz" } });
      expect(screen.getByText("No learned dance matches your search.")).toBeInTheDocument();
    });

    it("filters the practice log by dance name on the server", async () => {
      mockLists([], []);
      const entry = (id: number, name: string) => ({
        id,
        choreography_id: id,
        choreography_name: name,
        practiced_on: "2026-11-20",
        confidence: "sure" as const,
        note: null,
        song_id: null,
        song_title: null,
        step: null,
      });
      const all = [entry(1, "Cowboy Boogie"), entry(2, "Waltz")];
      vi.mocked(fetchPracticeLog).mockImplementation(async ({ q }) => {
        const data = all.filter((e) => e.choreography_name.toLowerCase().includes(q ?? ""));
        return { data, total: data.length };
      });
      renderSection("log");
      await screen.findByText("Waltz");

      fireEvent.change(screen.getByRole("searchbox"), { target: { value: "waltz" } });
      await waitFor(() => expect(screen.queryByText("Cowboy Boogie")).toBeNull());
      expect(screen.getByText("Waltz")).toBeInTheDocument();
      expect(fetchPracticeLog).toHaveBeenLastCalledWith({ limit: 50, offset: 0, q: "waltz" });

      fireEvent.change(screen.getByRole("searchbox"), { target: { value: "xyz" } });
      expect(await screen.findByText("No practice matches your search.")).toBeInTheDocument();
    });

    it("loads more log entries on demand", async () => {
      mockLists([], []);
      const entry = (id: number) => ({
        id,
        choreography_id: id,
        choreography_name: `Dance ${id}`,
        practiced_on: "2026-11-20",
        confidence: "sure" as const,
        note: null,
        song_id: null,
        song_title: null,
        step: null,
      });
      vi.mocked(fetchPracticeLog)
        .mockResolvedValueOnce({ data: [entry(1)], total: 2 })
        .mockResolvedValueOnce({ data: [entry(2)], total: 2 });
      renderSection("log");
      await screen.findByText("Dance 1");

      fireEvent.click(screen.getByRole("button", { name: "Load more" }));

      expect(await screen.findByText("Dance 2")).toBeInTheDocument();
      expect(screen.getByText("Dance 1")).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
    });
  });

  describe("dashboard", () => {
    it("shows popular dances without learned dances and loads more on intersection", async () => {
      let intersect: IntersectionObserverCallback | undefined;
      vi.stubGlobal(
        "IntersectionObserver",
        class {
          constructor(callback: IntersectionObserverCallback) {
            intersect = callback;
          }
          observe() {}
          disconnect() {}
        },
      );
      try {
        mockLists([], []);
        vi.mocked(fetchRepertoireStatistics).mockResolvedValue({ ...statistics, total: 0 });
        vi.mocked(fetchCopperKnobStatus).mockResolvedValue({ enabled: true });
        vi.mocked(fetchCopperKnobPopular).mockResolvedValue({
          skipped: 1,
          data: Array.from({ length: 14 }, (_, index) => ({
            rank: index + 1,
            ref: `REF${index}`,
            title: `Popular ${index + 1}`,
            choreographer: "A choreographer",
            level: "Beginner",
            music: "Song - Artist",
            count: "32",
            wall: "4",
            url: `https://www.copperknob.co.uk/stepsheets/REF${index}/dance`,
            matches:
              index === 0
                ? [
                    { id: 8, name: "A very long existing choreography name" },
                    { id: 9, name: "Another existing choreography" },
                  ]
                : index === 1
                  ? [{ id: 10, name: "Single match" }]
                  : [],
          })),
        });
        renderSection("dashboard");
        expect(await screen.findByText(/No learned dances yet/)).toBeInTheDocument();
        expect(
          await screen.findByRole("heading", { name: "Most popular on CopperKnob" }),
        ).toBeInTheDocument();
        const firstMatch = screen.getByRole("link", {
          name: "View dance: A very long existing choreography name (ID 8)",
        });
        const secondMatch = screen.getByRole("link", {
          name: "View dance: Another existing choreography (ID 9)",
        });
        expect(firstMatch).toHaveAttribute("href", "/choreographies/8");
        expect(firstMatch).toHaveTextContent("View dance #8");
        expect(firstMatch).not.toHaveTextContent("A very long existing choreography name");
        expect(firstMatch).toHaveClass("btn-primary");
        expect(firstMatch.closest(".popular__card")).not.toHaveClass(
          "popular__card--not-in-collection",
        );
        expect(secondMatch).toHaveAttribute("href", "/choreographies/9");
        expect(secondMatch).toHaveTextContent("View dance #9");
        expect(
          screen.getByRole("link", { name: "View dance: Single match (ID 10)" }),
        ).toHaveTextContent("View dance");
        expect(screen.getAllByText("Beginner")[0].closest(".level-badge")).toHaveClass(
          "level-color-beginner-base",
        );
        const add = screen.getAllByRole("link", { name: "Add to collection" })[0];
        expect(add.closest(".popular__card")).toHaveClass("popular__card--not-in-collection");
        expect(add).toHaveAttribute("href", "/choreographies/new?copperknobRef=REF2");
        expect(add).toHaveAttribute("target", "_blank");
        expect(add).toHaveClass("btn-primary");
        expect(screen.getAllByRole("link", { name: "View on CopperKnob" })).toHaveLength(12);
        expect(screen.queryByText("Popular 13")).not.toBeInTheDocument();
        await waitFor(() => expect(intersect).toBeDefined());
        act(() =>
          intersect?.(
            [{ isIntersecting: true } as IntersectionObserverEntry],
            {} as IntersectionObserver,
          ),
        );
        expect(screen.getByText("Popular 13")).toBeInTheDocument();
        expect(fetchCopperKnobPopular).toHaveBeenCalledOnce();
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it("hides popular dances without a configured key", async () => {
      mockLists([], []);
      renderSection("dashboard");
      await waitFor(() => expect(fetchCopperKnobStatus).toHaveBeenCalled());
      expect(fetchCopperKnobPopular).not.toHaveBeenCalled();
      expect(
        screen.queryByRole("heading", { name: "Most popular on CopperKnob" }),
      ).not.toBeInTheDocument();
    });

    it("reports an unavailable popular list", async () => {
      mockLists([], []);
      vi.mocked(fetchCopperKnobStatus).mockResolvedValue({ enabled: true });
      vi.mocked(fetchCopperKnobPopular).mockRejectedValueOnce(new Error("unavailable"));
      renderSection("dashboard");
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Could not load CopperKnob popular dances",
      );
    });

    it("shows the repertoire statistics and hides the dance search", async () => {
      mockLists([], []);
      renderSection("dashboard");

      expect(await screen.findByRole("region", { name: "By level" })).toBeInTheDocument();
      expect(screen.getByRole("region", { name: "Over time" })).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
      expect(screen.queryByRole("searchbox")).toBeNull();
      expect(fetchRepertoireStatistics).toHaveBeenCalled();
    });

    it("offers the dance search in the other sections", async () => {
      mockLists([], []);
      renderSection("wishlist");

      expect(
        await screen.findByRole("searchbox", { name: "Search dances by name" }),
      ).toBeInTheDocument();
    });

    it("refreshes the statistics when a dance is marked as learned", async () => {
      let wishlist = [makeChoreography(1, "Wished Dance", "wishlist")];
      vi.mocked(searchChoreographies).mockImplementation(async (filters) =>
        page(filters.learning_status === "wishlist" ? wishlist : []),
      );
      vi.mocked(setChoreographyLearningStatus).mockImplementation(async (id, status) => {
        wishlist = [];
        return { choreography_id: id, status, status_date: "2026-11-26" };
      });
      renderSection("wishlist");
      await screen.findByText("Wished Dance");
      await waitFor(() => expect(fetchRepertoireStatistics).toHaveBeenCalledTimes(1));

      fireEvent.click(screen.getByRole("button", { name: /Learning status: Wishlist/ }));
      fireEvent.click(screen.getByRole("button", { name: "Learned" }));

      await waitFor(() => expect(fetchRepertoireStatistics).toHaveBeenCalledTimes(2));
    });
  });
});
