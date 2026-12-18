import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fireEvent, screen, waitFor } from "@testing-library/react";

import {
  archiveDanceGroup,
  createDanceGroup,
  deleteDanceGroup,
  getDanceGroups,
  updateDanceGroup,
} from "../../../features/dance-groups/api";
import { DanceGroupsAdmin } from "../../../features/dance-groups/views/DanceGroupsAdmin";
import { renderWithQueryClient as render } from "../../helpers/renderWithQueryClient";

const mockNavigate = vi.fn();

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock("../../../features/dance-groups/api", () => ({
  getDanceGroups: vi.fn(),
  createDanceGroup: vi.fn(),
  updateDanceGroup: vi.fn(),
  deleteDanceGroup: vi.fn(),
  archiveDanceGroup: vi.fn(),
}));

const activeGroup = {
  id: 1,
  name: "Alpha Group",
  created_at: "2024-01-01",
  archived_at: null,
  can_archive: true,
};

describe("DanceGroupsAdmin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDanceGroups).mockResolvedValue([activeGroup]);
    vi.mocked(createDanceGroup).mockResolvedValue({ ...activeGroup, id: 3, name: "New Group" });
    vi.mocked(updateDanceGroup).mockResolvedValue({ ...activeGroup, name: "Renamed Group" });
    vi.mocked(deleteDanceGroup).mockResolvedValue({ message: "ok" });
    vi.mocked(archiveDanceGroup).mockResolvedValue({ ...activeGroup, archived_at: "2024-06-01" });
  });

  it("archives a group after confirmation and reloads the list", async () => {
    vi.spyOn(globalThis, "confirm").mockReturnValue(true);
    render(
      <MemoryRouter>
        <DanceGroupsAdmin mode="list" />
      </MemoryRouter>,
    );
    await screen.findByText("Alpha Group");
    vi.mocked(getDanceGroups).mockResolvedValue([]);

    fireEvent.click(screen.getByRole("button", { name: "Archive Alpha Group" }));

    await waitFor(() => expect(archiveDanceGroup).toHaveBeenCalledWith(1));
    await waitFor(() => expect(screen.queryByText("Alpha Group")).not.toBeInTheDocument());
  });

  it("does not archive when the confirmation is declined", async () => {
    vi.spyOn(globalThis, "confirm").mockReturnValue(false);
    render(
      <MemoryRouter>
        <DanceGroupsAdmin mode="list" />
      </MemoryRouter>,
    );
    await screen.findByText("Alpha Group");

    fireEvent.click(screen.getByRole("button", { name: "Archive Alpha Group" }));

    expect(archiveDanceGroup).not.toHaveBeenCalled();
  });

  it("disables archiving with an explanation while courses are running or planned", async () => {
    vi.mocked(getDanceGroups).mockResolvedValue([{ ...activeGroup, can_archive: false }]);
    render(
      <MemoryRouter>
        <DanceGroupsAdmin mode="list" />
      </MemoryRouter>,
    );
    await screen.findByText("Alpha Group");

    const button = screen.getByRole("button", { name: "Archive Alpha Group" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("title", expect.stringMatching(/running or planned/));
  });

  it("shows the server message when archiving fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(globalThis, "confirm").mockReturnValue(true);
    vi.mocked(archiveDanceGroup).mockRejectedValue(
      Object.assign(new Error("Request failed with status code 409"), {
        isAxiosError: true,
        response: {
          status: 409,
          data: { error: "Dance group still has running or planned courses" },
        },
      }),
    );
    render(
      <MemoryRouter>
        <DanceGroupsAdmin mode="list" />
      </MemoryRouter>,
    );
    await screen.findByText("Alpha Group");

    fireEvent.click(screen.getByRole("button", { name: "Archive Alpha Group" }));

    expect(
      await screen.findByText("Dance group still has running or planned courses"),
    ).toBeInTheDocument();
  });

  it("loads and renders existing dance groups in list mode", async () => {
    render(
      <MemoryRouter>
        <DanceGroupsAdmin mode="list" />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(getDanceGroups).toHaveBeenCalledTimes(1);
    });

    expect(await screen.findByText("Alpha Group")).toBeInTheDocument();
    expect(screen.getByText("Group #1")).toBeInTheDocument();
  });

  it("edits a group name and saves changes", async () => {
    render(
      <MemoryRouter>
        <DanceGroupsAdmin mode="list" />
      </MemoryRouter>,
    );

    await screen.findByText("Alpha Group");

    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    const input = screen.getByDisplayValue("Alpha Group");
    fireEvent.change(input, { target: { value: "Renamed Group" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    await waitFor(() => {
      expect(updateDanceGroup).toHaveBeenCalledWith(1, "Renamed Group");
    });
  });

  it("creates a new group in create mode and navigates to detail page", async () => {
    render(
      <MemoryRouter>
        <DanceGroupsAdmin mode="create" />
      </MemoryRouter>,
    );

    fireEvent.change(screen.getByLabelText("Group Name"), { target: { value: "New Group" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Group" }));

    await waitFor(() => {
      expect(createDanceGroup).toHaveBeenCalledWith("New Group");
      expect(mockNavigate).toHaveBeenCalledWith("/admin/dance-groups/3");
    });
  });
});
