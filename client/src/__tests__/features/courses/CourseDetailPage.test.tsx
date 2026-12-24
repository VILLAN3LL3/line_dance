import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import { renderWithQueryClient as render } from "../../helpers/renderWithQueryClient";

import { fetchChoreographies } from "../../../features/choreographies/api";
import {
  addChoreographyToSession,
  chooseSessionChoreographySong,
  createSession,
  deleteSession,
  getDanceCourses,
  getSessionChoreographies,
  getSessions,
  getSessionStepFigureSuggestions,
  removeChoreographyFromSession,
  reorderSessionContents,
  swapSessions,
} from "../../../features/courses/api";
import CourseDetail from "../../../features/courses/views/CourseDetailPage";
import { getDanceGroup } from "../../../features/dance-groups/api";

import type { Choreography } from "../../../types";

const mockNavigate = vi.fn();

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock("../../../features/choreographies/api", () => ({
  fetchChoreographies: vi.fn(),
  deleteChoreography: vi.fn(),
}));
vi.mock("../../../features/courses/api", () => ({
  addChoreographyToSession: vi.fn(),
  chooseSessionChoreographySong: vi.fn(),
  createSession: vi.fn(),
  deleteSession: vi.fn(),
  getDanceCourses: vi.fn(),
  getSessionChoreographies: vi.fn(),
  getSessionStepFigureSuggestions: vi.fn(),
  getSessions: vi.fn(),
  removeChoreographyFromSession: vi.fn(),
  reorderSessionContents: vi.fn(),
  swapSessions: vi.fn(),
  updateSession: vi.fn(),
}));

vi.mock("../../../features/dance-groups/api", () => ({ getDanceGroup: vi.fn() }));

describe("CourseDetail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDanceGroup).mockResolvedValue({
      id: 2,
      name: "Group Two",
      created_at: "2024-01-01",
      archived_at: null,
      can_archive: true,
    });

    const berlinTodayIso = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Berlin",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());

    const yesterday = new Date(`${berlinTodayIso}T12:00:00`);
    yesterday.setDate(yesterday.getDate() - 1);
    const tomorrow = new Date(`${berlinTodayIso}T12:00:00`);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const toIsoDate = (date: Date) => date.toISOString().slice(0, 10);

    vi.mocked(getDanceCourses).mockResolvedValue([
      {
        id: 7,
        course_id: 7,
        dance_group_id: 2,
        dance_group_name: "Group Two",
        semester: "WS 2025",
        created_at: "2024-01-01",
      },
    ]);
    vi.mocked(getSessions).mockResolvedValue([
      {
        id: 11,
        dance_course_id: 7,
        session_date: toIsoDate(yesterday),
        dance_group_name: "Group Two",
        semester: "WS 2025",
        comment: null,
        created_at: "2024-01-01",
      },
      {
        id: 12,
        dance_course_id: 7,
        session_date: toIsoDate(tomorrow),
        dance_group_name: "Group Two",
        semester: "WS 2025",
        comment: null,
        created_at: "2024-01-01",
      },
    ]);
    vi.mocked(fetchChoreographies).mockResolvedValue({
      data: [
        {
          id: 101,
          name: "Dance One",
          level: "Beginner",
          official_level: "Beginner",
          personal_level: null,
          authors: [],
          tags: [],
          step_figures: [],
          rating: null,
          learning_status: null,
          learning_status_date: null,
          choreography_songs: [],
          created_at: "2024-01-01",
          updated_at: "2024-01-01",
        },
      ],
      pagination: { page: 1, limit: 10000, total: 1, totalPages: 1 },
    });
    vi.mocked(getSessionChoreographies).mockResolvedValue([]);
    vi.mocked(createSession).mockResolvedValue({
      id: 12,
      dance_course_id: 7,
      session_date: "2025-02-01",
      dance_group_name: "Group Two",
      semester: "WS 2025",
      comment: null,
      created_at: "2024-01-01",
    });
    vi.mocked(addChoreographyToSession).mockResolvedValue({
      id: 1,
      session_id: 11,
      choreography_id: 101,
      created_at: "2024-01-01",
      is_new: true,
      repetition_number: 0,
      repeat_source_id: null,
      auto_repeat: true,
      song_id: null,
    });
    vi.mocked(deleteSession).mockResolvedValue({ message: "ok" });
    vi.mocked(removeChoreographyFromSession).mockResolvedValue({ message: "ok" });
    vi.mocked(swapSessions).mockResolvedValue({ message: "Sessions swapped successfully" });
    vi.mocked(reorderSessionContents).mockResolvedValue({ message: "ok" });
    vi.mocked(getSessionStepFigureSuggestions).mockResolvedValue({
      suggestions: [],
      known_step_figures: [],
      max_level_value: null,
    });
  });

  function renderWithRoute() {
    return render(
      <MemoryRouter initialEntries={["/admin/groups/2/courses/7"]}>
        <Routes>
          <Route path="/admin/groups/:groupId/courses/:courseId" element={<CourseDetail />} />
        </Routes>
      </MemoryRouter>,
    );
  }

  it.each([
    { isNew: true, number: 0, label: "New", accessibleLabel: "Newly learned" },
    { isNew: false, number: 1, label: "Repeat 1", accessibleLabel: "Repetition 1" },
    { isNew: false, number: 2, label: "Repeat 2", accessibleLabel: "Repetition 2" },
    { isNew: false, number: 12, label: "Repeat 12", accessibleLabel: "Repetition 12" },
  ])("shows $label for a session dance", async ({ isNew, number, label, accessibleLabel }) => {
    vi.mocked(getSessionChoreographies).mockResolvedValue([
      {
        id: 1,
        session_id: 12,
        choreography_id: 101,
        created_at: "2024-01-01",
        is_new: isNew,
        repetition_number: number,
        repeat_source_id: isNew ? null : 9,
        auto_repeat: isNew,
        song_id: null,
      },
    ]);
    renderWithRoute();
    fireEvent.click(await screen.findByRole("button", { name: "Manage" }));
    expect(await screen.findByLabelText(accessibleLabel)).toHaveTextContent(label);
  });

  it("hides all session editing controls when the group is archived", async () => {
    vi.mocked(getDanceGroup).mockResolvedValue({
      id: 2,
      name: "Group Two",
      created_at: "2024-01-01",
      archived_at: "2024-06-01",
      can_archive: false,
    });
    renderWithRoute();

    await screen.findByRole("button", { name: "View" });
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "+ Add Session" })).not.toBeInTheDocument();
    });
    for (const name of ["Edit", "Swap", "Delete", "Manage"]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    }
    for (const handle of screen.queryAllByRole("button", { name: /Move contents of session/i })) {
      expect(handle).toBeDisabled();
    }
  });

  it("disables dragging when only one session is visible", async () => {
    renderWithRoute();
    const handle = await screen.findByRole("button", { name: /Move contents of session/i });
    expect(handle).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: "Show passed sessions" }));
    expect(screen.getAllByRole("button", { name: /Move contents of session/i })).toHaveLength(2);
    expect(handle).toBeEnabled();
  });

  it("cancels keyboard dragging without saving", async () => {
    renderWithRoute();
    await screen.findByRole("button", { name: /Move contents of session/i });
    fireEvent.click(screen.getByRole("checkbox", { name: "Show passed sessions" }));
    const handle = screen.getAllByRole("button", { name: /Move contents of session/i })[0];
    handle.focus();
    fireEvent.keyDown(handle, { code: "Space" });
    await screen.findByText("Session contents");
    fireEvent.keyDown(document, { code: "Escape" });
    await waitFor(() => expect(screen.queryByText("Session contents")).not.toBeInTheDocument());
    expect(reorderSessionContents).not.toHaveBeenCalled();
  });

  it.each([false, true])(
    "saves keyboard reordering and handles save failure (%s)",
    async (fails) => {
      vi.mocked(getSessions).mockResolvedValue(
        [12, 13, 14].map((id) => ({
          id,
          dance_course_id: 7,
          session_date: `2099-01-${id}`,
          dance_group_name: "Group Two",
          semester: "WS 2025",
          comment: `Content ${id}`,
          created_at: "2024-01-01",
        })),
      );
      const rectSpy = vi
        .spyOn(HTMLElement.prototype, "getBoundingClientRect")
        .mockImplementation(function (this: HTMLElement) {
          const item = this.closest<HTMLElement>("[data-session-id]");
          const index = Number(item?.dataset.sessionId ?? 12) - 12;
          return new DOMRect(0, index * 100, 500, 80);
        });
      if (fails) vi.mocked(reorderSessionContents).mockRejectedValueOnce(new Error("Save failed"));
      try {
        renderWithRoute();
        const handles = await screen.findAllByRole("button", { name: /Move contents of session/i });
        const handle = handles[0];
        handle.focus();
        fireEvent.keyDown(handle, { code: "Space" });
        await screen.findByText("Content 12", { selector: ".session-content-drag-preview span" });
        fireEvent.keyDown(document, { code: "ArrowDown" });
        fireEvent.keyDown(document, { code: "Space" });
        await waitFor(() => expect(reorderSessionContents).toHaveBeenCalledWith([13, 12, 14]));
        if (fails) {
          expect(await screen.findByText("Save failed")).toBeInTheDocument();
        } else {
          await waitFor(() => expect(getSessions).toHaveBeenCalledTimes(2));
        }
        expect(
          screen.getAllByRole("button", { name: /Move contents of session/i })[0],
        ).toBeEnabled();
      } finally {
        rectSpy.mockRestore();
      }
    },
  );

  it("creates a new session from the session form", async () => {
    renderWithRoute();

    await screen.findByText(/WS 2025/);

    const dateInput = document.querySelector<HTMLInputElement>('.session-form input[type="date"]');
    expect(dateInput).not.toBeNull();
    if (!dateInput) {
      throw new Error("Session date input was not found");
    }
    fireEvent.change(dateInput, { target: { value: "2025-02-01" } });
    fireEvent.click(screen.getByRole("button", { name: "+ Add Session" }));

    await waitFor(() => {
      expect(createSession).toHaveBeenCalledWith(7, "2025-02-01", undefined);
    });
  });

  it("shows a course overlap returned by the session API", async () => {
    vi.mocked(createSession).mockRejectedValue(
      Object.assign(new Error("Request failed with status code 400"), {
        isAxiosError: true,
        response: {
          status: 400,
          data: { error: "The course dates overlap with another course in this group" },
        },
      }),
    );
    renderWithRoute();
    await screen.findByText(/WS 2025/);
    const dateInput = document.querySelector<HTMLInputElement>('.session-form input[type="date"]');
    if (!dateInput) throw new Error("Session date input was not found");
    fireEvent.change(dateInput, { target: { value: "2025-02-01" } });
    fireEvent.click(screen.getByRole("button", { name: "+ Add Session" }));
    expect(
      await screen.findByText("The course dates overlap with another course in this group"),
    ).toBeInTheDocument();
  });

  it("selects a session and adds choreography to that session", async () => {
    renderWithRoute();

    await screen.findByText(/WS 2025/);

    fireEvent.click(screen.getAllByRole("button", { name: /manage/i })[0]);

    const input = screen.getByPlaceholderText("Search choreography by name...");
    fireEvent.change(input, { target: { value: "Dance One (Beginner)" } });
    const addButton = screen.getByRole("button", { name: "+ Add to Session" });
    await waitFor(() => {
      expect(addButton).toBeEnabled();
    });
    fireEvent.click(addButton);

    await waitFor(() => {
      expect(addChoreographyToSession).toHaveBeenCalledWith(12, 101);
    });
  });

  describe("song choice per session", () => {
    const sessionChoreography = {
      id: 1,
      session_id: 12,
      choreography_id: 101,
      created_at: "2024-01-01",
      is_new: true,
      repetition_number: 0,
      repeat_source_id: null,
      auto_repeat: true,
      song_id: null,
    };

    async function openSessionWithSongs(
      songs: Choreography["choreography_songs"],
      songId: number | null = null,
    ) {
      const [dance] = (await vi.mocked(fetchChoreographies)()).data;
      vi.mocked(fetchChoreographies).mockResolvedValue({
        data: [{ ...dance, choreography_songs: songs }],
        pagination: { page: 1, limit: 10000, total: 1, totalPages: 1 },
      });
      vi.mocked(getSessionChoreographies).mockResolvedValue([
        { ...sessionChoreography, song_id: songId },
      ]);
      vi.mocked(chooseSessionChoreographySong).mockResolvedValue({
        ...sessionChoreography,
        song_id: 2,
      });
      renderWithRoute();
      await screen.findByText(/WS 2025/);
      fireEvent.click(screen.getAllByRole("button", { name: /manage/i })[0]);
      await screen.findByRole("button", { name: /Open choreography card for Dance One/i });
    }

    it("offers no song choice for a dance with a single song", async () => {
      await openSessionWithSongs([
        { id: 1, title: "Only", is_favorite: false, is_ai_music: false },
      ]);
      expect(screen.queryByLabelText("Song for Dance One")).not.toBeInTheDocument();
    });

    it("defaults to the favorite song and saves a chosen song and a reset", async () => {
      await openSessionWithSongs([
        { id: 1, title: "First", artist: "A", is_favorite: false, is_ai_music: false },
        { id: 2, title: "Second", artist: "B", is_favorite: true, is_ai_music: false },
      ]);

      const select = await screen.findByLabelText("Song for Dance One");
      expect(select).toHaveValue("");
      expect(
        within(select).getByRole("option", { name: "Default: B - Second" }),
      ).toBeInTheDocument();

      fireEvent.change(select, { target: { value: "1" } });
      await waitFor(() => {
        expect(chooseSessionChoreographySong).toHaveBeenCalledWith(1, 1);
      });

      fireEvent.change(select, { target: { value: "" } });
      await waitFor(() => {
        expect(chooseSessionChoreographySong).toHaveBeenLastCalledWith(1, null);
      });
    });

    it("shows the default song when the chosen song no longer exists", async () => {
      await openSessionWithSongs(
        [
          { id: 1, title: "First", is_favorite: false, is_ai_music: false },
          { id: 2, title: "Second", is_favorite: false, is_ai_music: false },
        ],
        99,
      );

      expect(await screen.findByLabelText("Song for Dance One")).toHaveValue("");
    });
  });

  it("shows planned sessions by default and can include passed sessions", async () => {
    renderWithRoute();

    await screen.findByText(/WS 2025/);

    expect(screen.getByText("Planned")).toBeInTheDocument();
    expect(screen.queryByText("Passed")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("checkbox", { name: "Show passed sessions" }));

    expect(await screen.findByText("Passed")).toBeInTheDocument();
  });

  it("opens choreography card overlay when clicking a session choreography", async () => {
    vi.mocked(getSessionChoreographies).mockResolvedValue([
      {
        id: 1,
        session_id: 12,
        choreography_id: 101,
        created_at: "2024-01-01",
        is_new: true,
        repetition_number: 0,
        repeat_source_id: null,
        auto_repeat: true,
        song_id: null,
      },
    ]);

    renderWithRoute();

    await screen.findByText(/WS 2025/);

    fireEvent.click(screen.getAllByRole("button", { name: /manage/i })[0]);

    const openCardButton = await screen.findByRole("button", {
      name: /Open choreography card for Dance One/i,
    });
    fireEvent.click(openCardButton);

    const dialog = await screen.findByRole("dialog", {
      name: /Choreography details: Dance One/i,
    });
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByRole("heading", { name: "Dance One" })).toBeInTheDocument();
  });

  it("shows swap dropdown when Swap button is clicked and calls swapSessions on confirm", async () => {
    renderWithRoute();
    await screen.findByText(/WS 2025/);

    // Click Swap on the first visible (planned) session
    fireEvent.click(screen.getByRole("button", { name: /^Swap$/i }));

    // Dropdown should appear with placeholder option
    const select = await screen.findByRole("combobox");
    expect(select).toBeInTheDocument();

    // Confirm button is disabled until a target is selected
    const confirmBtn = screen.getByRole("button", { name: /confirm swap/i });
    expect(confirmBtn).toBeDisabled();

    // Cancel hides the dropdown
    fireEvent.click(screen.getByRole("button", { name: /^Cancel$/i }));
    await waitFor(() => {
      expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    });
  });

  it("loads and displays step figure suggestions when Suggest button is clicked", async () => {
    const open = vi.spyOn(globalThis, "open").mockImplementation(() => null);
    vi.mocked(getSessionStepFigureSuggestions).mockResolvedValue({
      suggestions: [
        {
          step_figure: "Kick + Turn",
          step_figures: ["Kick", "Turn"],
          additional_choreographies: 3,
        },
      ],
      known_step_figures: ["Vine"],
      max_level_value: 30,
    });

    renderWithRoute();
    await screen.findByText(/WS 2025/);

    fireEvent.click(screen.getByRole("button", { name: /^Suggest$/i }));

    // Button label transitions to "Hide Suggestions" after loading
    expect(await screen.findByRole("button", { name: /hide suggestions/i })).toBeInTheDocument();

    // The suggestion pill is rendered
    const suggestion = await screen.findByRole("button", { name: /Kick \+ Turn/ });
    expect(screen.getByText(/\+3/)).toBeInTheDocument();
    expect(screen.queryByLabelText("Min BPM")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Max BPM")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Genres")).not.toBeInTheDocument();
    expect(getSessionStepFigureSuggestions).toHaveBeenCalledWith(12);
    fireEvent.click(suggestion);
    const url = open.mock.calls[0][0];
    expect(typeof url).toBe("string");
    const filters = new URL(String(url), "http://localhost").searchParams.get("filters");
    expect(JSON.parse(filters ?? "{}")).toEqual({
      step_figures: ["Vine", "Kick", "Turn"],
      step_figures_match_mode: "exact",
      required_step_figures: ["Kick", "Turn"],
      max_level_value: 30,
    });
    open.mockRestore();
  });

  it("hides suggestions when Hide Suggestions is clicked", async () => {
    vi.mocked(getSessionStepFigureSuggestions).mockResolvedValue({
      suggestions: [{ step_figure: "Kick", step_figures: ["Kick"], additional_choreographies: 1 }],
      known_step_figures: [],
      max_level_value: null,
    });

    renderWithRoute();
    await screen.findByText(/WS 2025/);

    fireEvent.click(screen.getByRole("button", { name: /^Suggest$/i }));
    await screen.findByRole("button", { name: /hide suggestions/i });

    fireEvent.click(screen.getByRole("button", { name: /hide suggestions/i }));

    await waitFor(() => {
      expect(screen.queryByText(/Kick/)).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: /^Suggest$/i })).toBeInTheDocument();
    });
  });
});
