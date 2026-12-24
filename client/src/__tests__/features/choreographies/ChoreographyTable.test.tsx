import { beforeEach, describe, expect, it, vi } from "vitest";

import { fireEvent, screen, waitFor } from "@testing-library/react";

import { useChoreographyTableViewModel } from "../../../features/choreographies/viewmodels/useChoreographyTableViewModel";
import { ChoreographyTable as ChoreographyTableView } from "../../../features/choreographies/views/ChoreographyTable";
import { getStepFigures } from "../../../features/metadata/api";
import { renderWithQueryClient as render } from "../../helpers/renderWithQueryClient";

import type { Choreography } from "../../../types";
import type { ComponentProps } from "react";
vi.mock("../../../features/metadata/api", () => ({
  getStepFigures: vi.fn(),
}));

const mockGetStepFigures = vi.mocked(getStepFigures);

const ChoreographyTable = ({
  choreographies,
  ...props
}: Omit<ComponentProps<typeof ChoreographyTableView>, "tableState" | "onToggleSort"> & {
  choreographies: Choreography[];
}) => {
  const table = useChoreographyTableViewModel(choreographies);
  return (
    <ChoreographyTableView
      {...props}
      tableState={table.state}
      onToggleSort={table.actions.toggleSort}
    />
  );
};

function makeChoreo(overrides: Partial<Choreography> = {}): Choreography {
  return {
    id: 1,
    name: "Alpha Dance",
    level: "Beginner",
    official_level: "Beginner",
    personal_level: null,
    count: 16,
    wall_count: 2,
    creation_year: 2020,
    authors: [],
    tags: ["a"],
    step_figures: ["Mambo"],
    rating: null,
    learning_status: null,
    learning_status_date: null,
    choreography_songs: [],
    created_at: "2020-01-01T00:00:00.000Z",
    updated_at: "2020-01-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("ChoreographyTable", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mockGetStepFigures.mockResolvedValue(["Mambo", "Cha Cha"]);
  });

  it("loads step-figure columns from API and renders rows", async () => {
    render(<ChoreographyTable choreographies={[makeChoreo()]} />);

    await waitFor(() => {
      expect(mockGetStepFigures).toHaveBeenCalledTimes(1);
    });

    expect(screen.getByText("Alpha Dance")).toBeInTheDocument();
    expect(await screen.findByTitle("Mambo")).toBeInTheDocument();
    expect(screen.getByTitle("Cha Cha")).toBeInTheDocument();
  });

  it("shows tempo, genre and length of the default song and sorts by them", async () => {
    const song = (id: number, bpm: number, genre: string, length_seconds: number) => ({
      id,
      title: `Song ${id}`,
      bpm,
      genre,
      length_seconds,
      is_favorite: false,
      is_ai_music: false,
    });
    render(
      <ChoreographyTable
        choreographies={[
          makeChoreo({ id: 1, name: "Fast", choreography_songs: [song(1, 150, "Pop", 180)] }),
          makeChoreo({ id: 2, name: "Slow", choreography_songs: [song(2, 90, "Country", 245)] }),
          makeChoreo({ id: 3, name: "Silent" }),
        ]}
      />,
    );

    expect(await screen.findByText("4:05")).toBeInTheDocument();
    expect(screen.getByText("Country")).toBeInTheDocument();
    const names = () =>
      screen
        .getAllByRole("row")
        .slice(1)
        .map((row) => row.querySelector("strong")?.textContent);

    fireEvent.click(screen.getByRole("columnheader", { name: "BPM" }));
    expect(names()).toEqual(["Slow", "Fast", "Silent"]);
    fireEvent.click(screen.getByRole("columnheader", { name: /^BPM/ }));
    expect(names()).toEqual(["Silent", "Fast", "Slow"]);
  });

  it("renders zero-valued numeric fields rather than placeholders", async () => {
    render(
      <ChoreographyTable
        choreographies={[makeChoreo({ count: 0, wall_count: 0, creation_year: 0 })]}
      />,
    );
    expect(await screen.findAllByText("0")).toHaveLength(3);
  });

  it("renders dynamic information category columns with checks only when a category exists", async () => {
    const { container } = render(
      <ChoreographyTable
        choreographies={[
          makeChoreo({
            choreography_information: [
              { category: "Restart", description: "Restart after wall 2" },
              { category: "Custom", description: "Face the front wall" },
              { category: "Custom", description: "Clap on count 8" },
            ],
          }),
          makeChoreo({
            id: 2,
            name: "Beta Dance",
            choreography_information: [{ category: "Ending", description: "Hold the pose" }],
          }),
        ]}
      />,
    );

    expect(await screen.findByRole("columnheader", { name: "Restart" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Custom" })).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Ending" })).toBeInTheDocument();

    const headers = Array.from(container.querySelectorAll("thead th"));
    const customCategoryIndex = headers.findIndex((header) =>
      header.textContent?.includes("Custom"),
    );
    const restartCategoryIndex = headers.findIndex((header) =>
      header.textContent?.includes("Restart"),
    );
    const endingCategoryIndex = headers.findIndex((header) =>
      header.textContent?.includes("Ending"),
    );
    const choreographyRows = Array.from(container.querySelectorAll("tbody tr"));
    const alphaCells = Array.from(choreographyRows[0].children);
    const betaCells = Array.from(choreographyRows[1].children);

    expect(alphaCells[customCategoryIndex]).toHaveTextContent("Available");
    expect(alphaCells[restartCategoryIndex]).toHaveTextContent("Available");
    expect(betaCells[customCategoryIndex]).toBeEmptyDOMElement();
    expect(betaCells[endingCategoryIndex]).toHaveTextContent("Available");
    expect(alphaCells[customCategoryIndex]).toHaveAttribute(
      "title",
      "Custom information available",
    );
    expect(screen.queryByText("Restart after wall 2")).not.toBeInTheDocument();
  });

  it("calls onSelect when row is clicked", async () => {
    const onSelect = vi.fn();
    render(<ChoreographyTable choreographies={[makeChoreo({ id: 10 })]} onSelect={onSelect} />);

    await waitFor(() => {
      expect(mockGetStepFigures).toHaveBeenCalled();
    });

    fireEvent.click(screen.getAllByText("Alpha Dance")[0].closest("tr") || document.body);
    expect(onSelect).toHaveBeenCalledWith(10);
  });

  it("calls onEdit/onDelete and does not bubble to onSelect", async () => {
    const onSelect = vi.fn();
    const onEdit = vi.fn();
    const onDelete = vi.fn();

    render(
      <ChoreographyTable
        choreographies={[makeChoreo({ id: 11 })]}
        onSelect={onSelect}
        onEdit={onEdit}
        onDelete={onDelete}
      />,
    );

    await waitFor(() => {
      expect(mockGetStepFigures).toHaveBeenCalled();
    });

    fireEvent.click(screen.getAllByTitle("Edit")[0]);
    const deleteButton = screen.getAllByTitle("Delete")[0];
    expect(deleteButton).toHaveClass("btn-secondary", "btn-small");
    expect(deleteButton).not.toHaveClass("btn-delete");
    fireEvent.click(deleteButton);

    expect(onEdit).toHaveBeenCalledWith(11);
    expect(onDelete).toHaveBeenCalledWith(11);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("opens external links from action buttons", async () => {
    const openSpy = vi.spyOn(globalThis, "open").mockImplementation(() => null);

    render(
      <ChoreographyTable
        choreographies={[
          makeChoreo({
            step_sheet_link: "https://example.com/sheet",
            demo_video_url: "https://example.com/demo",
            tutorial_video_url: "https://example.com/tutorial",
          }),
        ]}
      />,
    );

    await waitFor(() => {
      expect(mockGetStepFigures).toHaveBeenCalled();
    });

    fireEvent.click(screen.getByTitle("Open Step Sheet"));
    fireEvent.click(screen.getByTitle("Open Demo Video"));
    fireEvent.click(screen.getByTitle("Open Tutorial Video"));

    expect(openSpy).toHaveBeenNthCalledWith(
      1,
      "https://example.com/sheet",
      "_blank",
      "noopener,noreferrer",
    );
    expect(openSpy).toHaveBeenNthCalledWith(
      2,
      "https://example.com/demo",
      "_blank",
      "noopener,noreferrer",
    );
    expect(openSpy).toHaveBeenNthCalledWith(
      3,
      "https://example.com/tutorial",
      "_blank",
      "noopener,noreferrer",
    );
  });
});
