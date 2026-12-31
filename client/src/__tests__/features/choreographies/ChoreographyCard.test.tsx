import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { fireEvent, screen, waitFor, within } from "@testing-library/react";

import {
  deleteChoreographyLearningStatus,
  deleteChoreographyRating,
  setChoreographyLearningStatus,
  setChoreographyRating,
} from "../../../features/choreographies/api";
import { buildChoreographyClipboardText } from "../../../features/choreographies/model/choreography-clipboard";
import { useChoreographyCardViewModel } from "../../../features/choreographies/viewmodels/useChoreographyCardViewModel";
import { ChoreographyCard as ChoreographyCardView } from "../../../features/choreographies/views/ChoreographyCard";
import { renderWithQueryClient as render } from "../../helpers/renderWithQueryClient";

vi.mock("../../../features/choreographies/api", () => ({
  deleteChoreographyLearningStatus: vi.fn().mockResolvedValue(undefined),
  deleteChoreographyRating: vi.fn().mockResolvedValue(undefined),
  setChoreographyLearningStatus: vi.fn().mockResolvedValue(undefined),
  setChoreographyRating: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("../../../features/metadata/api", () => ({
  getCountryCodes: vi.fn().mockResolvedValue({}),
}));

import type { Choreography } from "../../../types";
import type { ComponentProps } from "react";

const ChoreographyCard = (
  props: Omit<ComponentProps<typeof ChoreographyCardView>, "cardViewModel">,
) => {
  const cardViewModel = useChoreographyCardViewModel();
  return <ChoreographyCardView {...props} cardViewModel={cardViewModel} />;
};

function makeChoreography(overrides: Partial<Choreography> = {}): Choreography {
  return {
    id: 42,
    name: "Neon Waltz",
    level: "Intermediate",
    official_level: "Intermediate",
    personal_level: null,
    count: 32,
    wall_count: 4,
    creation_year: 2024,
    step_sheet_link: "https://example.com/step-sheet",
    demo_video_url: "https://example.com/demo",
    tutorial_video_url: "https://example.com/tutorial",
    authors: ["Alice", "Bob"],
    tags: ["smooth", "classic"],
    step_figures: ["Weave", "Rock Step"],
    choreography_information: [
      { id: 1, category: "Restart", description: "Has restart" },
      { id: 2, category: "Tag", description: "Has tag" },
    ],
    rating: null,
    learning_status: null,
    learning_status_date: null,
    choreography_songs: [],
    created_at: "2024-01-01T00:00:00.000Z",
    updated_at: "2024-01-02T00:00:00.000Z",
    ...overrides,
  };
}

describe("ChoreographyCard", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("shows a linked CopperKnob flag only when a source is available", () => {
    const url = "https://www.copperknob.co.uk/stepsheets/ABC123/example";
    const onParentClick = vi.fn();
    const { rerender } = render(
      <div onClick={onParentClick}>
        <ChoreographyCard choreography={makeChoreography({ copperknob_source_url: url })} />
      </div>,
    );

    const link = screen.getByRole("link", { name: "Data from CopperKnob" });
    expect(link).toHaveAttribute("href", url);
    expect(link).toHaveAttribute("title", "Data from CopperKnob");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link.querySelector("img")).toHaveAttribute("alt", "");
    fireEvent.click(link);
    expect(onParentClick).not.toHaveBeenCalled();

    rerender(
      <div onClick={onParentClick}>
        <ChoreographyCard choreography={makeChoreography()} />
      </div>,
    );
    expect(screen.queryByRole("link", { name: "Data from CopperKnob" })).toBeNull();
  });

  it("fades overflowing choreographers until clicked and supports collapsing again", () => {
    const originalGetComputedStyle = globalThis.getComputedStyle;
    vi.spyOn(globalThis, "getComputedStyle").mockImplementation((element) => {
      const style = originalGetComputedStyle(element);
      if (element.classList.contains("authors-text")) {
        Object.defineProperty(style, "lineHeight", { value: "19.5px" });
      }
      return style;
    });
    vi.spyOn(HTMLElement.prototype, "scrollHeight", "get").mockReturnValue(60);
    const onParentClick = vi.fn();
    const authors = ["Alice", "Bob", "Charlie", "Danielle", "Eleanor"];
    const { container } = render(
      <div onClick={onParentClick}>
        <ChoreographyCard choreography={makeChoreography({ authors })} />
      </div>,
    );

    const text = container.querySelector(".authors-text");
    expect(text).toHaveClass("authors-text-collapsed", "authors-text-faded");
    const toggle = screen.getByRole("button", { name: "Show all choreographers" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(toggle);

    expect(text).not.toHaveClass("authors-text-collapsed");
    expect(text).not.toHaveClass("authors-text-faded");
    expect(screen.getByText(authors.join(", "))).toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(onParentClick).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Show fewer choreographers" }));
    expect(text).toHaveClass("authors-text-collapsed", "authors-text-faded");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("does not fade or offer expansion for names fitting within two lines", () => {
    const { container } = render(<ChoreographyCard choreography={makeChoreography()} />);

    expect(container.querySelector(".authors-text")).not.toHaveClass("authors-text-faded");
    expect(screen.queryByRole("button", { name: "Show all choreographers" })).toBeNull();
    expect(screen.getByText("Alice, Bob")).toBeInTheDocument();
  });

  it("omits the choreographers section when no names are available", () => {
    const { container } = render(
      <ChoreographyCard choreography={makeChoreography({ authors: [] })} />,
    );
    expect(container.querySelector(".authors")).toBeNull();
  });

  it("separates choreographers from step figures without adding an accessible separator", () => {
    const { container } = render(<ChoreographyCard choreography={makeChoreography()} />);
    const divider = container.querySelector(".card-content-divider");

    expect(divider).toHaveAttribute("aria-hidden", "true");
    expect(divider?.previousElementSibling).toHaveClass("authors");
    expect(divider?.nextElementSibling).toHaveClass("step-figures");
  });

  it("omits the divider when either section is absent", () => {
    const { container, rerender } = render(
      <ChoreographyCard choreography={makeChoreography({ authors: [] })} />,
    );
    expect(container.querySelector(".card-content-divider")).toBeNull();

    rerender(
      <ChoreographyCard
        choreography={makeChoreography({ step_figures: [], choreography_information: [] })}
      />,
    );
    expect(container.querySelector(".card-content-divider")).toBeNull();
  });

  it("renders core choreography fields and links", () => {
    render(<ChoreographyCard choreography={makeChoreography()} />);

    expect(screen.getByText("Neon Waltz (2024)")).toBeInTheDocument();
    expect(screen.getByText("Intermediate")).toBeInTheDocument();
    expect(screen.getByText("32 C · 4 W")).toHaveClass("card-header-subtitle");
    expect(screen.getByText("Alice, Bob")).toBeInTheDocument();
    expect(screen.getByText("#smooth")).toBeInTheDocument();
    expect(screen.getByText("#classic")).toBeInTheDocument();
    expect(screen.queryByText(/Choreographers:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Count\/Wall/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Step Figures:/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Hash Tags:/)).not.toBeInTheDocument();
    expect(screen.getByText("Restart")).toBeInTheDocument();
    expect(screen.getByText("Tag")).toBeInTheDocument();
    expect(screen.queryByText("Restart Information")).not.toBeInTheDocument();
    expect(screen.queryByText("Tag Information")).not.toBeInTheDocument();

    expect(screen.getByRole("link", { name: /open step sheet in a new tab/i })).toHaveAttribute(
      "href",
      "https://example.com/step-sheet",
    );
    expect(screen.getByRole("link", { name: /watch demo/i })).toHaveAttribute(
      "href",
      "https://example.com/demo",
    );
    expect(screen.getByRole("link", { name: /watch tutorial/i })).toHaveAttribute(
      "href",
      "https://example.com/tutorial",
    );

    const tutorialAction = screen.getByRole("link", { name: "Open tutorial in a new tab" });
    expect(tutorialAction).toHaveAttribute("href", "https://example.com/tutorial");
    expect(tutorialAction).toHaveAttribute("target", "_blank");
    expect(tutorialAction).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("displays and copies zero-valued numeric fields", () => {
    const choreography = makeChoreography({ count: 0, wall_count: 0, creation_year: 0 });
    render(<ChoreographyCard choreography={choreography} />);
    expect(screen.getByText("Neon Waltz (0)")).toBeInTheDocument();
    expect(screen.getByText("0 C · 0 W")).toBeInTheDocument();
    expect(buildChoreographyClipboardText(choreography)).toContain("Count / Wall: 0 / 0");
    expect(buildChoreographyClipboardText(choreography)).toContain("Neon Waltz (0)");
  });

  it("omits the tutorial footer action when no tutorial URL is available", () => {
    render(<ChoreographyCard choreography={makeChoreography({ tutorial_video_url: undefined })} />);

    expect(
      screen.queryByRole("link", { name: "Open tutorial in a new tab" }),
    ).not.toBeInTheDocument();
  });

  it("shows restart/tag badges in small cards even without step figures", () => {
    render(
      <ChoreographyCard
        choreography={makeChoreography({
          step_figures: [],
          choreography_information: [
            { id: 3, category: "Restart", description: "Restart after wall 2" },
            { id: 12, category: "Restart", description: "Restart after wall 4" },
            { id: 4, category: "Tag", description: "Tag after chorus" },
            { id: 7, category: "Ending", description: "Finish facing forward" },
            { id: 8, category: "Intro", description: "Start after the first eight" },
            { id: 9, category: "Sequence", description: "Repeat the second wall" },
            { id: 10, category: "Styling", description: "Add arm styling" },
            { id: 11, category: "Freestyle", description: "Keep it relaxed" },
          ],
        })}
      />,
    );

    expect(screen.getByText("Restart")).toHaveAttribute(
      "title",
      "Restart after wall 2\nRestart after wall 4",
    );
    expect(screen.getByText("Tag")).toHaveAttribute("title", "Tag after chorus");
    for (const category of ["Ending", "Intro", "Sequence", "Styling", "Freestyle"]) {
      expect(screen.getByText(category)).toBeInTheDocument();
    }
    expect(screen.getByText("Freestyle").querySelector("svg")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(screen.queryByText("No step figures")).not.toBeInTheDocument();
    expect(screen.queryByText("Restart Information")).not.toBeInTheDocument();
    expect(screen.queryByText("Tag Information")).not.toBeInTheDocument();
  });

  it("shows a single song without alternatives and with search buttons on the detail card", () => {
    render(
      <ChoreographyCard
        choreography={makeChoreography({
          choreography_songs: [
            {
              id: 1,
              title: "Faded",
              artist: "Alan Walker",
              is_favorite: false,
              is_ai_music: false,
            },
          ],
        })}
        videoEmbedMode="all"
      />,
    );

    expect(screen.getByText("Faded by Alan Walker")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Alternative songs/ })).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: 'Open "Alan Walker - Faded" on YouTube' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: 'Open "Alan Walker - Faded" on Spotify' }),
    ).toBeInTheDocument();
  });

  it("shows the favorite and lets alternatives be expanded and collapsed", () => {
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    render(
      <ChoreographyCard
        choreography={makeChoreography({
          choreography_songs: [
            {
              id: 1,
              title: "Remix",
              artist: "DJ",
              note: "faster",
              is_favorite: false,
              is_ai_music: false,
            },
            { id: 2, title: "Original", artist: "Queen", is_favorite: true, is_ai_music: false },
          ],
        })}
        videoEmbedMode="all"
      />,
    );

    expect(screen.getByText("Original by Queen")).toBeInTheDocument();
    const toggle = screen.getByRole("button", { name: "Alternative songs (1)" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle.querySelector("svg.lucide-chevron-down")).toBeInTheDocument();
    expect(screen.queryByText("DJ - Remix")).not.toBeInTheDocument();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle.querySelector("svg.lucide-chevron-up")).toBeInTheDocument();
    const alternatives = toggle.closest(".alternative-songs");
    expect(alternatives).toHaveTextContent("DJ - Remix");
    expect(alternatives).toHaveTextContent("faster");
    expect(alternatives).not.toHaveTextContent("Original");
    expect(screen.getByRole("button", { name: 'Open "DJ - Remix" on YouTube' })).toHaveClass(
      "btn-primary",
    );
    expect(screen.getByRole("button", { name: 'Open "DJ - Remix" on Spotify' })).toHaveClass(
      "btn-primary",
    );
    fireEvent.click(screen.getByRole("button", { name: 'Open "DJ - Remix" on YouTube' }));
    expect(open).toHaveBeenCalledWith(
      "https://www.youtube.com/results?search_query=DJ+Remix",
      "_blank",
      "noopener,noreferrer",
    );
    fireEvent.click(screen.getByRole("button", { name: 'Open "DJ - Remix" on Spotify' }));
    expect(open).toHaveBeenLastCalledWith(
      "https://open.spotify.com/search/DJ+Remix",
      "_blank",
      "noopener,noreferrer",
    );
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle.querySelector("svg.lucide-chevron-down")).toBeInTheDocument();
    expect(screen.queryByText("DJ - Remix")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Queen - Original" on YouTube/ })).toBeInTheDocument();
  });

  it("shows tempo, genre and length of the favorite and of the alternative songs", () => {
    render(
      <ChoreographyCard
        choreography={makeChoreography({
          choreography_songs: [
            {
              id: 1,
              title: "Remix",
              artist: "DJ",
              bpm: 140,
              genre: "Dance",
              is_favorite: false,
              is_ai_music: false,
            },
            {
              id: 2,
              title: "Original",
              artist: "Queen",
              bpm: 120,
              genre: "Rock",
              length_seconds: 225,
              is_favorite: true,
              is_ai_music: false,
            },
          ],
        })}
        videoEmbedMode="all"
      />,
    );

    expect(screen.getByText("120 BPM · Rock · 3:45")).toBeInTheDocument();
    const toggle = screen.getByRole("button", { name: "Alternative songs (1)" });
    fireEvent.click(toggle);
    const alternatives = toggle.closest(".alternative-songs");
    expect(alternatives).toHaveTextContent("140 BPM · Dance");
  });

  it("marks songs with AI music", () => {
    render(
      <ChoreographyCard
        choreography={makeChoreography({
          choreography_songs: [
            { id: 1, title: "Synthetic", is_favorite: true, is_ai_music: true },
            { id: 2, title: "Human", is_favorite: false, is_ai_music: false },
          ],
        })}
        videoEmbedMode="all"
      />,
    );

    expect(screen.getAllByText("AI music")).toHaveLength(1);
  });

  it("shows no music line for songs without metadata", () => {
    const { container } = render(
      <ChoreographyCard
        choreography={makeChoreography({
          choreography_songs: [{ id: 1, title: "Plain", is_favorite: false, is_ai_music: false }],
        })}
      />,
    );

    expect(container.querySelector(".song-music")).toBeNull();
  });

  it("links to a stored link instead of a search and shows a song that has no artist", () => {
    render(
      <ChoreographyCard
        choreography={makeChoreography({
          choreography_songs: [
            {
              id: 1,
              title: "Solo",
              youtube_url: "https://youtu.be/abc",
              is_favorite: false,
              is_ai_music: false,
            },
          ],
        })}
      />,
    );

    expect(screen.getByRole("link", { name: /on YouTube/i })).toHaveAttribute(
      "href",
      "https://youtu.be/abc",
    );
    expect(screen.queryByRole("link", { name: /on Spotify/i })).not.toBeInTheDocument();
  });

  it("shows every information category and description on the detail card", () => {
    render(
      <ChoreographyCard
        choreography={makeChoreography({
          choreography_information: [
            { id: 5, category: "Ending", description: "Hold the final pose" },
            { id: 6, category: "Custom", description: "Face the front wall" },
          ],
        })}
        videoEmbedMode="all"
      />,
    );

    expect(screen.getByText("Ending")).toBeInTheDocument();
    expect(screen.getByText("Hold the final pose")).toBeInTheDocument();
    expect(screen.getByText("Custom")).toBeInTheDocument();
    expect(screen.getByText("Face the front wall")).toBeInTheDocument();
  });

  it("embeds only one YouTube video in default single mode (demo has priority)", () => {
    render(
      <ChoreographyCard
        choreography={makeChoreography({
          demo_video_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
          tutorial_video_url: "https://youtu.be/9bZkp7q19f0",
        })}
      />,
    );

    expect(screen.getByTitle("Demo video for Neon Waltz")).toBeInTheDocument();
    expect(screen.queryByTitle("Tutorial video for Neon Waltz")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /watch demo/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /watch tutorial/i })).not.toBeInTheDocument();
  });

  it("embeds tutorial in single mode when demo URL is missing", () => {
    render(
      <ChoreographyCard
        choreography={makeChoreography({
          demo_video_url: undefined,
          tutorial_video_url: "https://youtu.be/9bZkp7q19f0",
        })}
      />,
    );

    expect(screen.getByTitle("Tutorial video for Neon Waltz")).toBeInTheDocument();
    expect(screen.queryByTitle("Demo video for Neon Waltz")).not.toBeInTheDocument();
  });

  it("embeds both YouTube videos in all mode", () => {
    render(
      <ChoreographyCard
        choreography={makeChoreography({
          demo_video_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
          tutorial_video_url: "https://youtu.be/9bZkp7q19f0",
        })}
        videoEmbedMode="all"
      />,
    );

    expect(screen.getByTitle("Demo video for Neon Waltz")).toBeInTheDocument();
    expect(screen.getByTitle("Tutorial video for Neon Waltz")).toBeInTheDocument();
  });

  it("calls onEdit and onDelete", () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();

    render(
      <ChoreographyCard choreography={makeChoreography()} onEdit={onEdit} onDelete={onDelete} />,
    );

    expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute(
      "href",
      "/choreographies/42/edit",
    );
    fireEvent.click(screen.getByRole("link", { name: "Edit" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete choreography" }));

    expect(onEdit).toHaveBeenCalledWith(42);
    expect(onDelete).toHaveBeenCalledWith(42);
  });

  it("offers a new-tab view link only on compact cards", () => {
    const { rerender } = render(<ChoreographyCard choreography={makeChoreography()} />);
    const link = screen.getByRole("link", { name: "View Neon Waltz" });
    expect(link).toHaveAttribute("href", "/choreographies/42");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");

    rerender(<ChoreographyCard choreography={makeChoreography()} videoEmbedMode="all" />);
    expect(screen.queryByRole("link", { name: "View Neon Waltz" })).not.toBeInTheDocument();
  });

  it("updates a choreography rating through the page view model", async () => {
    render(<ChoreographyCard choreography={makeChoreography()} />);

    fireEvent.click(screen.getByRole("button", { name: /open rating editor/i }));
    fireEvent.click(screen.getByRole("button", { name: "Rate 4 stars" }));

    await waitFor(() => {
      expect(setChoreographyRating).toHaveBeenCalledWith(42, 4);
    });
    expect(deleteChoreographyRating).not.toHaveBeenCalled();
  });

  it("closes the rating editor without changing the rating or opening the card", () => {
    const onParentClick = vi.fn();
    render(
      <div onClick={onParentClick}>
        <ChoreographyCard choreography={makeChoreography({ rating: 3 })} />
      </div>,
    );

    fireEvent.click(screen.getByRole("button", { name: /open rating editor/i }));
    expect(screen.getByRole("button", { name: "Rate 3 stars" })).toHaveFocus();
    fireEvent.mouseEnter(screen.getByRole("button", { name: "Rate 5 stars" }));
    const close = screen.getByRole("button", { name: "Close rating editor" });
    expect(close.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    fireEvent.click(close);

    expect(screen.queryByRole("button", { name: "Close rating editor" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Rate 5 stars" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /current rating 3 out of 5/i })).toHaveFocus();
    expect(setChoreographyRating).not.toHaveBeenCalled();
    expect(deleteChoreographyRating).not.toHaveBeenCalled();
    expect(onParentClick).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: /open rating editor/i }));
    expect(screen.getByRole("button", { name: "Rate 5 stars" })).not.toHaveClass("star-filled");
  });

  it("shows YouTube and Spotify footer links only when the song has an artist or stored links", () => {
    const { rerender } = render(
      <ChoreographyCard
        choreography={makeChoreography({
          choreography_songs: [{ id: 1, title: "Faded", is_favorite: false, is_ai_music: false }],
        })}
      />,
    );

    expect(screen.queryByRole("link", { name: /on YouTube/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /on Spotify/i })).not.toBeInTheDocument();

    rerender(
      <ChoreographyCard
        choreography={makeChoreography({
          choreography_songs: [
            {
              id: 1,
              title: "Faded",
              artist: "Alan Walker",
              is_favorite: false,
              is_ai_music: false,
            },
          ],
        })}
      />,
    );

    const youtubeLink = screen.getByRole("link", { name: /on YouTube/i });
    const spotifyLink = screen.getByRole("link", { name: /on Spotify/i });

    expect(youtubeLink).toHaveAttribute(
      "href",
      "https://www.youtube.com/results?search_query=Alan+Walker+Faded",
    );
    expect(spotifyLink).toHaveAttribute(
      "href",
      "https://open.spotify.com/search/Alan+Walker+Faded",
    );
  });

  it.each([
    ["wishlist", "Wishlist"],
    ["learned", "Learned"],
  ] as const)("shows the %s icon before the title", (status, label) => {
    render(<ChoreographyCard choreography={makeChoreography({ learning_status: status })} />);

    const icon = screen.getByRole("button", {
      name: `Learning status: ${label}. Open status editor`,
    });
    expect(icon.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(icon.closest("h3")?.textContent).toBe("Neon Waltz (2024)");
  });

  it("shows no icon and no date without a learning status", () => {
    const { container } = render(<ChoreographyCard choreography={makeChoreography()} />);

    expect(screen.queryByRole("button", { name: /Learning status:/ })).toBeNull();
    expect(container.querySelector(".learning-status-date")).toBeNull();
  });

  it("shows since when the status was set, also as tooltip of the icon", () => {
    render(
      <ChoreographyCard
        choreography={makeChoreography({
          learning_status: "learned",
          learning_status_date: "2026-11-24",
        })}
      />,
    );

    expect(screen.getByText("Learned since 2026-11-24")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Learning status: Learned/ })).toHaveAttribute(
      "title",
      "Learned since 2026-11-24",
    );
  });

  it("has no learning status buttons in the card footer", () => {
    const { container } = render(<ChoreographyCard choreography={makeChoreography()} />);

    expect(container.querySelector(".card-actions")).not.toHaveTextContent(/Wishlist|Learned/);
    expect(screen.queryByRole("button", { name: "Wishlist" })).toBeNull();
  });

  it("opens the status editor from the title when the dance has no status", () => {
    render(<ChoreographyCard choreography={makeChoreography()} />);

    const title = screen.getByRole("button", { name: "Neon Waltz (2024)" });
    expect(title).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("group", { name: "Learning status" })).toBeNull();

    fireEvent.click(title);

    const editor = screen.getByRole("group", { name: "Learning status" });
    expect(
      within(editor)
        .getAllByRole("button")
        .map((button) => button.getAttribute("aria-label")),
    ).toEqual(["Wishlist", "Learned", "No status", "Close status editor"]);
    expect(
      within(editor).getByRole("button", { name: "No status" }).querySelector("svg"),
    ).toHaveAttribute("aria-hidden", "true");
    expect(within(editor).getByRole("button", { name: "No status" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(title).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(title);
    expect(screen.queryByRole("group", { name: "Learning status" })).toBeNull();
  });

  it("opens the status editor from the icon and marks the current status", () => {
    render(<ChoreographyCard choreography={makeChoreography({ learning_status: "wishlist" })} />);

    fireEvent.click(screen.getByRole("button", { name: /Learning status: Wishlist/ }));

    const editor = screen.getByRole("group", { name: "Learning status" });
    expect(within(editor).getByRole("button", { name: "Wishlist" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.queryByRole("button", { name: /Learning status: Wishlist/ })).toBeNull();
  });

  it("closes the status editor with the close button without changing anything", () => {
    render(<ChoreographyCard choreography={makeChoreography({ learning_status: "wishlist" })} />);
    fireEvent.click(screen.getByRole("button", { name: /Learning status: Wishlist/ }));

    fireEvent.click(screen.getByRole("button", { name: "Close status editor" }));

    expect(screen.queryByRole("group", { name: "Learning status" })).toBeNull();
    expect(screen.getByRole("button", { name: /Learning status: Wishlist/ })).toBeInTheDocument();
    expect(setChoreographyLearningStatus).not.toHaveBeenCalled();
    expect(deleteChoreographyLearningStatus).not.toHaveBeenCalled();
  });

  it("closes the status editor with Escape without changing anything", () => {
    render(<ChoreographyCard choreography={makeChoreography({ learning_status: "wishlist" })} />);
    fireEvent.click(screen.getByRole("button", { name: /Learning status: Wishlist/ }));

    fireEvent.keyDown(screen.getByRole("button", { name: "Wishlist" }), { key: "Escape" });

    expect(screen.queryByRole("group", { name: "Learning status" })).toBeNull();
    expect(setChoreographyLearningStatus).not.toHaveBeenCalled();
    expect(deleteChoreographyLearningStatus).not.toHaveBeenCalled();
  });

  it("moves the focus into the editor when it is opened from the icon", () => {
    render(<ChoreographyCard choreography={makeChoreography({ learning_status: "learned" })} />);

    fireEvent.click(screen.getByRole("button", { name: /Learning status: Learned/ }));

    expect(screen.getByRole("button", { name: "Learned" })).toHaveFocus();
  });

  it("closes the editor with Escape when it was opened from the title", () => {
    render(<ChoreographyCard choreography={makeChoreography()} />);
    const title = screen.getByRole("button", { name: "Neon Waltz (2024)" });
    fireEvent.click(title);
    expect(screen.getByRole("group", { name: "Learning status" })).toBeInTheDocument();

    fireEvent.keyDown(title, { key: "Escape" });

    expect(screen.queryByRole("group", { name: "Learning status" })).toBeNull();
    expect(setChoreographyLearningStatus).not.toHaveBeenCalled();
  });

  it("sets a status from the editor, closes it and reflects the change immediately", async () => {
    render(<ChoreographyCard choreography={makeChoreography()} />);

    fireEvent.click(screen.getByRole("button", { name: "Neon Waltz (2024)" }));
    fireEvent.click(screen.getByRole("button", { name: "Wishlist" }));

    expect(screen.queryByRole("group", { name: "Learning status" })).toBeNull();
    expect(screen.getByRole("button", { name: /Learning status: Wishlist/ })).toBeInTheDocument();
    await waitFor(() => {
      expect(setChoreographyLearningStatus).toHaveBeenCalledWith(42, "wishlist");
    });
  });

  it("switches between the statuses", async () => {
    render(<ChoreographyCard choreography={makeChoreography({ learning_status: "wishlist" })} />);

    fireEvent.click(screen.getByRole("button", { name: /Learning status: Wishlist/ }));
    fireEvent.click(screen.getByRole("button", { name: "Learned" }));

    await waitFor(() => {
      expect(setChoreographyLearningStatus).toHaveBeenCalledWith(42, "learned");
    });
    expect(deleteChoreographyLearningStatus).not.toHaveBeenCalled();
  });

  it("clears the status with the 'No status' option", async () => {
    render(<ChoreographyCard choreography={makeChoreography({ learning_status: "learned" })} />);

    fireEvent.click(screen.getByRole("button", { name: /Learning status: Learned/ }));
    fireEvent.click(screen.getByRole("button", { name: "No status" }));

    await waitFor(() => {
      expect(deleteChoreographyLearningStatus).toHaveBeenCalledWith(42);
    });
    expect(setChoreographyLearningStatus).not.toHaveBeenCalled();
  });

  it("does not save when the current status is picked again", () => {
    render(<ChoreographyCard choreography={makeChoreography({ learning_status: "learned" })} />);

    fireEvent.click(screen.getByRole("button", { name: /Learning status: Learned/ }));
    fireEvent.click(screen.getByRole("button", { name: "Learned" }));

    expect(screen.queryByRole("group", { name: "Learning status" })).toBeNull();
    expect(setChoreographyLearningStatus).not.toHaveBeenCalled();
  });

  it("falls back to the stored status when saving fails", async () => {
    vi.mocked(setChoreographyLearningStatus).mockRejectedValueOnce(new Error("offline"));
    render(<ChoreographyCard choreography={makeChoreography()} />);

    fireEvent.click(screen.getByRole("button", { name: "Neon Waltz (2024)" }));
    fireEvent.click(screen.getByRole("button", { name: "Learned" }));

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: /Learning status:/ })).toBeNull();
    });
  });

  it("marks a personal level in the badge and keeps the official level in the title", () => {
    render(
      <ChoreographyCard
        choreography={makeChoreography({
          level: "Advanced",
          official_level: "Intermediate",
          personal_level: "Advanced",
        })}
      />,
    );

    const badge = screen.getByText("Advanced").closest(".level-badge");
    expect(badge).toHaveAttribute("title", "Personal level (official: Intermediate)");
    expect(screen.getByText(/Personal level, official level Intermediate/)).toBeInTheDocument();
  });

  it("does not mark the level when no personal level exists", () => {
    render(<ChoreographyCard choreography={makeChoreography()} />);

    expect(screen.getByText("Intermediate").closest(".level-badge")).not.toHaveAttribute("title");
    expect(screen.queryByText(/Personal level, official level/)).toBeNull();
  });

  it("copies formatted choreography text to clipboard when copy action is clicked", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    const choreography = makeChoreography();
    render(<ChoreographyCard choreography={choreography} />);

    fireEvent.click(screen.getByRole("button", { name: /copy choreography details/i }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
      expect(writeText).toHaveBeenCalledWith(buildChoreographyClipboardText(choreography, {}));
    });
  });
});
