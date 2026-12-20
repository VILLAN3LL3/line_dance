import { describe, expect, it } from "vitest";

import { fireEvent, render, screen } from "@testing-library/react";

import { YouTubeVideo } from "../../shared/ui";

describe("YouTubeVideo", () => {
  const src = "https://www.youtube-nocookie.com/embed/abc123";

  it("does not load the iframe until the video is played", () => {
    const { container } = render(<YouTubeVideo src={src} title="Demo" />);

    expect(container.querySelector("iframe")).toBeNull();
    expect(container.querySelector("img")).toHaveAttribute(
      "src",
      "https://i.ytimg.com/vi/abc123/hqdefault.jpg",
    );
  });

  it("mounts an autoplaying iframe after clicking play", () => {
    const { container } = render(<YouTubeVideo src={src} title="Demo" />);

    fireEvent.click(screen.getByRole("button", { name: "Play: Demo" }));

    const iframe = container.querySelector("iframe");
    expect(iframe).toHaveAttribute("src", `${src}?autoplay=1`);
    expect(iframe).not.toHaveAttribute("allow", expect.stringContaining("encrypted-media"));
    expect(screen.queryByRole("button", { name: "Play: Demo" })).not.toBeInTheDocument();
  });
});
