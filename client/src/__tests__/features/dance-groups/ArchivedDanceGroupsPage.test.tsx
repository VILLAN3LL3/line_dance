import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { fireEvent, screen, waitFor } from "@testing-library/react";

import { getDanceGroups, reactivateDanceGroup } from "../../../features/dance-groups/api";
import ArchivedDanceGroupsPage from "../../../features/dance-groups/views/ArchivedDanceGroupsPage";
import { renderWithQueryClient as render } from "../../helpers/renderWithQueryClient";

const mockNavigate = vi.fn();

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return { ...actual, useNavigate: () => mockNavigate };
});

vi.mock("../../../features/dance-groups/api", () => ({
  getDanceGroups: vi.fn(),
  reactivateDanceGroup: vi.fn(),
}));

const archivedGroup = {
  id: 4,
  name: "Old Group",
  created_at: "2020-01-01",
  archived_at: "2024-06-01",
  can_archive: false,
};

const renderPage = () =>
  render(
    <MemoryRouter>
      <ArchivedDanceGroupsPage />
    </MemoryRouter>,
  );

describe("ArchivedDanceGroupsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getDanceGroups).mockResolvedValue([archivedGroup]);
    vi.mocked(reactivateDanceGroup).mockResolvedValue({
      ...archivedGroup,
      archived_at: null,
      can_archive: true,
    });
  });

  it("requests the archived groups and lists them", async () => {
    renderPage();

    expect(await screen.findByText("Old Group")).toBeInTheDocument();
    expect(getDanceGroups).toHaveBeenCalledWith(true);
  });

  it("shows an empty state without archived groups", async () => {
    vi.mocked(getDanceGroups).mockResolvedValue([]);
    renderPage();

    expect(await screen.findByText("No archived dance groups.")).toBeInTheDocument();
  });

  it("reactivates a group and refreshes the list", async () => {
    renderPage();
    await screen.findByText("Old Group");
    vi.mocked(getDanceGroups).mockResolvedValue([]);

    fireEvent.click(screen.getByRole("button", { name: "Reactivate Old Group" }));

    await waitFor(() => expect(reactivateDanceGroup).toHaveBeenCalledWith(4));
    await waitFor(() => expect(screen.queryByText("Old Group")).not.toBeInTheDocument());
  });

  it("shows the server message when reactivation fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(reactivateDanceGroup).mockRejectedValue(
      Object.assign(new Error("Request failed with status code 409"), {
        isAxiosError: true,
        response: { status: 409, data: { error: "Dance group is not archived" } },
      }),
    );
    renderPage();
    await screen.findByText("Old Group");

    fireEvent.click(screen.getByRole("button", { name: "Reactivate Old Group" }));

    expect(await screen.findByText("Dance group is not archived")).toBeInTheDocument();
  });

  it("opens the read-only details of an archived group", async () => {
    renderPage();
    await screen.findByText("Old Group");

    fireEvent.click(screen.getByRole("button", { name: "View Details" }));

    expect(mockNavigate).toHaveBeenCalledWith("/admin/dance-groups/4");
  });
});
