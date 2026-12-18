import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import { fetchChoreographies } from "../../../features/choreographies/api";
import {
  deleteDanceCourse,
  exportDanceCoursePdf,
  exportParticipantCoursePdf,
  getDanceCourses,
  getSessions,
} from "../../../features/courses/api";
import {
  archiveDanceGroup,
  getDanceGroup,
  getGroupBaseStepFigures,
  getGroupMaxLevel,
  getLearnedChoreographies,
  getStepFigureSuggestions,
  reactivateDanceGroup,
  updateGroupBaseStepFigures,
  updateGroupMaxLevel,
} from "../../../features/dance-groups/api";
import DanceGroupDetail from "../../../features/dance-groups/views/DanceGroupDetail";
import { getLevels } from "../../../features/metadata/api";
import { getStepFiguresWithIds } from "../../../features/step-figures/api";
import { renderWithQueryClient as render } from "../../helpers/renderWithQueryClient";

const mockNavigate = vi.fn();

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock("../../../features/choreographies/api", () => ({ fetchChoreographies: vi.fn() }));
vi.mock("../../../features/courses/api", () => ({
  deleteDanceCourse: vi.fn(),
  exportDanceCoursePdf: vi.fn(),
  exportParticipantCoursePdf: vi.fn(),
  getDanceCourses: vi.fn(),
  getSessions: vi.fn(),
}));
vi.mock("../../../features/dance-groups/api", () => ({
  archiveDanceGroup: vi.fn(),
  getDanceGroup: vi.fn(),
  getGroupBaseStepFigures: vi.fn(),
  getGroupMaxLevel: vi.fn(),
  getLearnedChoreographies: vi.fn(),
  getStepFigureSuggestions: vi.fn(),
  reactivateDanceGroup: vi.fn(),
  updateGroupBaseStepFigures: vi.fn(),
  updateGroupMaxLevel: vi.fn(),
}));
vi.mock("../../../features/metadata/api", () => ({
  getLevels: vi.fn(),
}));
vi.mock("../../../features/step-figures/api", () => ({ getStepFiguresWithIds: vi.fn() }));

const activeGroup = {
  id: 1,
  name: "Group One",
  max_group_level_value: 30,
  created_at: "2024-01-01",
  archived_at: null,
  can_archive: true,
};

describe("DanceGroupDetail", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(getDanceGroup).mockResolvedValue(activeGroup);
    vi.mocked(archiveDanceGroup).mockResolvedValue({ ...activeGroup, archived_at: "2024-06-01" });
    vi.mocked(reactivateDanceGroup).mockResolvedValue(activeGroup);
    vi.mocked(getDanceCourses).mockResolvedValue([
      {
        id: 1,
        dance_group_id: 1,
        dance_group_name: "Group One",
        semester: "WS 2024",
        start_date: "2020-01-01",
        youtube_playlist_url: "https://www.youtube.com/playlist?list=PL1234567890",
        created_at: "2024-01-01",
      },
      {
        id: 2,
        dance_group_id: 1,
        dance_group_name: "Group One",
        semester: "WS 2099",
        start_date: "2099-01-01",
        created_at: "2024-01-01",
      },
    ]);
    vi.mocked(getSessions).mockResolvedValue([]);
    vi.mocked(getLearnedChoreographies).mockResolvedValue([]);
    vi.mocked(getLevels).mockResolvedValue([
      { id: 1, name: "BEGINNER", value: 30 },
      { id: 2, name: "ADVANCED", value: 150 },
    ]);
    vi.mocked(getGroupMaxLevel).mockResolvedValue({ max_group_level_value: 30 });
    vi.mocked(updateGroupMaxLevel).mockResolvedValue({ max_group_level_value: 150 });
    vi.mocked(fetchChoreographies).mockResolvedValue({
      data: [
        {
          id: 10,
          name: "Dance X",
          level: "Beginner",
          official_level: "Beginner",
          personal_level: null,
          authors: [],
          tags: [],
          step_figures: ["Mambo"],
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
    vi.mocked(deleteDanceCourse).mockResolvedValue({ message: "ok" });
    vi.mocked(exportDanceCoursePdf).mockResolvedValue(
      new Blob(["pdf"], { type: "application/pdf" }),
    );
    vi.mocked(exportParticipantCoursePdf).mockResolvedValue(
      new Blob(["pdf"], { type: "application/pdf" }),
    );
    vi.mocked(getStepFigureSuggestions).mockResolvedValue([]);
    vi.mocked(getGroupBaseStepFigures).mockResolvedValue([]);
    vi.mocked(getStepFiguresWithIds).mockResolvedValue([]);
    vi.mocked(updateGroupBaseStepFigures).mockResolvedValue([]);
  });

  function renderWithRoute() {
    return render(
      <MemoryRouter initialEntries={["/admin/dance-groups/1"]}>
        <Routes>
          <Route path="/admin/dance-groups/:groupId" element={<DanceGroupDetail />} />
        </Routes>
      </MemoryRouter>,
    );
  }

  it("archives the group from the detail page after confirmation", async () => {
    vi.spyOn(globalThis, "confirm").mockReturnValue(true);
    renderWithRoute();
    const button = await screen.findByRole("button", { name: "Archive" });
    await waitFor(() => expect(button).toBeEnabled());

    fireEvent.click(button);

    await waitFor(() => expect(archiveDanceGroup).toHaveBeenCalledWith(1));
  });

  it("hides the archive button while the group cannot be archived", async () => {
    vi.mocked(getDanceGroup).mockResolvedValue({ ...activeGroup, can_archive: false });
    renderWithRoute();

    await screen.findByRole("heading", { name: "Group One" });
    expect(screen.queryByRole("button", { name: "Archive" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Reactivate" })).not.toBeInTheDocument();
  });

  describe("when the group is archived", () => {
    beforeEach(() => {
      vi.mocked(getDanceGroup).mockResolvedValue({
        ...activeGroup,
        archived_at: "2024-06-01",
        can_archive: false,
      });
    });

    it("shows passed courses by default and lets the filter be switched off", async () => {
      vi.mocked(getDanceCourses).mockResolvedValue([
        {
          id: 5,
          dance_group_id: 1,
          dance_group_name: "Group One",
          semester: "WS 2019",
          created_at: "2024-01-01",
        },
      ]);
      vi.mocked(getSessions).mockResolvedValue([
        {
          id: 50,
          dance_course_id: 5,
          session_date: "2019-10-01",
          dance_group_name: "Group One",
          semester: "WS 2019",
          comment: null,
          created_at: "2024-01-01",
        },
      ]);
      renderWithRoute();

      expect(await screen.findByText("(WS 2019)")).toBeInTheDocument();
      const passedFilter = screen.getByRole("checkbox", { name: "Passed" });
      expect(passedFilter).toBeChecked();

      fireEvent.click(passedFilter);

      expect(passedFilter).not.toBeChecked();
      expect(screen.queryByText("(WS 2019)")).not.toBeInTheDocument();
    });

    it("is read-only and offers reactivation instead of archiving", async () => {
      renderWithRoute();

      expect(await screen.findByText("Archived")).toBeInTheDocument();
      for (const name of ["+ New Course", "Edit", "Delete", "Archive"]) {
        expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
      }
      expect(screen.getByRole("button", { name: "View Sessions" })).toBeInTheDocument();
      expect(screen.getByLabelText("Max group level")).toBeDisabled();
    });

    it("reactivates the group", async () => {
      renderWithRoute();
      const button = await screen.findByRole("button", { name: "Reactivate" });
      await waitFor(() => expect(button).toBeEnabled());

      fireEvent.click(button);

      await waitFor(() => expect(reactivateDanceGroup).toHaveBeenCalledWith(1));
    });
  });

  it("shows two-figure suggestions without music filters", async () => {
    vi.mocked(getStepFigureSuggestions).mockResolvedValue([
      { step_figure: "Kick + Turn", step_figures: ["Kick", "Turn"], additional_choreographies: 2 },
    ]);
    renderWithRoute();
    expect(await screen.findByRole("button", { name: "Kick + Turn" })).toBeInTheDocument();
    expect(screen.queryByLabelText("Min BPM")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Max BPM")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Genres")).not.toBeInTheDocument();
  });

  it("shows running courses by default and can include planned courses", async () => {
    renderWithRoute();

    await screen.findByText("Group One");

    expect(screen.getByText("(WS 2024)")).toBeInTheDocument();
    expect(screen.queryByText("(WS 2099)")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("checkbox", { name: "Planned" }));

    expect(await screen.findByText("(WS 2099)")).toBeInTheDocument();
  });

  it("offers the PDF exports for a course in a menu and reports a failure", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    URL.createObjectURL = vi.fn(() => "blob:pdf");
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    renderWithRoute();
    await screen.findByText("Group One");

    const openMenu = async () => {
      const toggle = screen.getByRole("button", { name: /PDF Export/ });
      await waitFor(() => expect(toggle).toBeEnabled());
      fireEvent.click(toggle);
    };

    await openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "Before Course" }));
    await waitFor(() => expect(exportDanceCoursePdf).toHaveBeenCalledWith(1));
    expect(exportParticipantCoursePdf).not.toHaveBeenCalled();

    await openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "After Course" }));
    await waitFor(() => expect(exportParticipantCoursePdf).toHaveBeenCalledWith(1));

    vi.mocked(exportParticipantCoursePdf).mockRejectedValue(new Error("boom"));
    await openMenu();
    fireEvent.click(screen.getByRole("menuitem", { name: "After Course" }));
    expect(await screen.findByText(/boom|PDF-Export fehlgeschlagen/)).toBeInTheDocument();
  });

  it("shows the next planned course by default when no running courses exist", async () => {
    vi.mocked(getDanceCourses).mockResolvedValue([
      {
        id: 3,
        dance_group_id: 1,
        dance_group_name: "Group One",
        semester: "SS 2100",
        start_date: "2100-04-01",
        created_at: "2024-01-01",
      },
      {
        id: 2,
        dance_group_id: 1,
        dance_group_name: "Group One",
        semester: "WS 2099",
        start_date: "2099-01-01",
        created_at: "2024-01-01",
      },
    ]);

    renderWithRoute();

    await screen.findByText("Group One");

    expect(screen.getByText("(WS 2099)")).toBeInTheDocument();
    expect(screen.queryByText("(SS 2100)")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("checkbox", { name: "Planned" }));

    expect(await screen.findByText("(SS 2100)")).toBeInTheDocument();
  });

  it("updates max group level from the select", async () => {
    renderWithRoute();
    await screen.findByText("Group One");

    fireEvent.change(screen.getByRole("combobox", { name: "Max group level" }), {
      target: { value: "150" },
    });

    await waitFor(() => {
      expect(updateGroupMaxLevel).toHaveBeenCalledWith(1, 150);
    });
  });

  it("shows a YouTube playlist link when present on a course", async () => {
    renderWithRoute();

    const youtubeLink = await screen.findByRole("link", { name: "Link: YouTube" });
    expect(youtubeLink).toHaveAttribute(
      "href",
      "https://www.youtube.com/playlist?list=PL1234567890",
    );
  });

  it("includes base step figures in the learned step figures tag cloud", async () => {
    vi.mocked(getGroupBaseStepFigures).mockResolvedValue([
      { id: 1, name: "Hip Bump" },
      { id: 2, name: "Kick" },
    ]);
    vi.mocked(getLearnedChoreographies).mockResolvedValue([]);

    renderWithRoute();
    await screen.findByText("Group One");

    const tagCloud = document.querySelector(".tags-container") as HTMLElement;
    expect(within(tagCloud).getByText("Hip Bump")).toBeInTheDocument();
    expect(within(tagCloud).getByText("Kick")).toBeInTheDocument();
  });

  it("merges base and choreo-derived step figures without duplicates", async () => {
    vi.mocked(getGroupBaseStepFigures).mockResolvedValue([{ id: 1, name: "Mambo" }]);
    vi.mocked(getLearnedChoreographies).mockResolvedValue([
      {
        dance_group_id: 1,
        dance_group_name: "Group One",
        choreography_id: 10,
        times_danced: 2,
        first_learned_date: "2020-01-01",
        last_danced_date: "2024-01-01",
      },
    ]);
    // choreography 10 has step_figure "Mambo" (same as base figure)

    renderWithRoute();
    await screen.findByText("Group One");

    // The tag cloud should contain exactly one "Mambo" entry
    const tagCloud = document.querySelector(".tags-container");
    const mamboTags = tagCloud
      ? [...tagCloud.querySelectorAll(".tag")].filter((t) => t.textContent === "Mambo")
      : [];
    expect(mamboTags).toHaveLength(1);
  });

  it("removes a base step figure when the remove button is clicked", async () => {
    vi.mocked(getGroupBaseStepFigures).mockResolvedValue([
      { id: 1, name: "Hip Bump" },
      { id: 2, name: "Kick" },
    ]);
    vi.mocked(updateGroupBaseStepFigures).mockResolvedValue([{ id: 2, name: "Kick" }]);

    renderWithRoute();
    await screen.findByText("Group One");
    await screen.findByLabelText("Remove Hip Bump");

    fireEvent.click(screen.getByLabelText("Remove Hip Bump"));

    await waitFor(() => {
      expect(updateGroupBaseStepFigures).toHaveBeenCalledWith(1, [2]);
    });
  });

  it("adds a base step figure when selected from the dropdown", async () => {
    vi.mocked(getGroupBaseStepFigures).mockResolvedValue([{ id: 1, name: "Hip Bump" }]);
    vi.mocked(getStepFiguresWithIds).mockResolvedValue([
      { id: 1, name: "Hip Bump" },
      { id: 2, name: "Vine" },
    ]);
    vi.mocked(updateGroupBaseStepFigures).mockResolvedValue([
      { id: 1, name: "Hip Bump" },
      { id: 2, name: "Vine" },
    ]);

    renderWithRoute();
    await screen.findByText("Group One");
    const select = await screen.findByLabelText("Add base step figure");

    fireEvent.change(select, { target: { value: "2" } });

    await waitFor(() => {
      expect(updateGroupBaseStepFigures).toHaveBeenCalledWith(1, [1, 2]);
    });
  });

  it("shows base and choreo-derived figures combined and sorted alphabetically", async () => {
    vi.mocked(getGroupBaseStepFigures).mockResolvedValue([
      { id: 1, name: "Kick" },
      { id: 2, name: "Hip Bump" },
    ]);
    vi.mocked(getLearnedChoreographies).mockResolvedValue([
      {
        dance_group_id: 1,
        dance_group_name: "Group One",
        choreography_id: 10,
        times_danced: 1,
        first_learned_date: "2020-01-01",
        last_danced_date: "2024-01-01",
      },
    ]);
    // choreography 10 has step_figure "Mambo"

    renderWithRoute();
    await screen.findByText("Group One");

    const tagCloud = document.querySelector(".tags-container");
    const names = tagCloud
      ? [...tagCloud.querySelectorAll(".tag")].map((t) => t.textContent ?? "")
      : [];
    expect(names.length).toBeGreaterThan(0);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });
});
