import React, { useState } from "react";

import { AppIcon } from "./AppIcon";

interface YouTubeVideoProps {
  src: string;
  title: string;
}

const getThumbnailUrl = (embedUrl: string): string | null => {
  const videoId = /\/embed\/([^/?#]+)/.exec(embedUrl)?.[1];
  return videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null;
};

// Firefox logs a "Feature Policy: Skipping unsupported feature name" warning for `allow="autoplay"`.
const supportsPermissionsPolicy = (): boolean =>
  typeof document !== "undefined" &&
  ("permissionsPolicy" in document || "featurePolicy" in document);

/**
 * The iframe is only mounted after a click: lists show many videos at once, and loading
 * dozens of YouTube embeds in parallel gets the connections reset.
 */
export const YouTubeVideo: React.FC<YouTubeVideoProps> = ({ src, title }) => {
  const [isActive, setIsActive] = useState(false);
  const thumbnailUrl = getThumbnailUrl(src);

  return (
    <div className="video-embed-wrapper">
      {isActive ? (
        <iframe
          width="560"
          height="315"
          src={`${src}?autoplay=1`}
          title={title}
          referrerPolicy="strict-origin-when-cross-origin"
          allow={supportsPermissionsPolicy() ? "autoplay" : undefined}
          allowFullScreen
        />
      ) : (
        <button
          type="button"
          className="video-embed-placeholder"
          title={title}
          aria-label={`Play: ${title}`}
          onClick={() => setIsActive(true)}
        >
          {thumbnailUrl && <img src={thumbnailUrl} alt="" loading="lazy" />}
          <span className="video-embed-play">
            <AppIcon name="play" />
          </span>
        </button>
      )}
    </div>
  );
};
