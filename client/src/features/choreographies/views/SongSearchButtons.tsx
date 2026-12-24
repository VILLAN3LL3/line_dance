import React from "react";

import { openInNewTab } from "../../../shared/browser/window";
import { formatSongLabel, resolveSongLinks } from "../model/song-search";
import { ActionButton, AppIcon } from "../../../shared/ui";
import type { ChoreographySong } from "../../../types";

/** Shown directly behind the song title. */
export const AiMusicBadge: React.FC<{ song: Pick<ChoreographySong, "is_ai_music"> }> = ({
  song,
}) => (song.is_ai_music ? <span className="badge badge-info song-ai-badge">AI music</span> : null);

interface SongSearchButtonsProps {
  song: Pick<
    ChoreographySong,
    "title" | "artist" | "youtube_url" | "spotify_url" | "note" | "is_ai_music"
  >;
  compact?: boolean;
}

/** Name of a song with buttons to YouTube and Spotify: stored links, otherwise a search. */
export const SongSearchButtons: React.FC<SongSearchButtonsProps> = ({ song, compact = false }) => {
  const label = formatSongLabel(song);
  const { youtubeUrl, spotifyUrl } = resolveSongLinks(song);
  const note = song.note?.trim();
  const links = [
    { url: youtubeUrl, name: "YouTube" },
    { url: spotifyUrl, name: "Spotify" },
  ].flatMap(({ url, ...link }) => (url ? [{ ...link, url }] : []));

  if (compact) {
    return (
      <div className="song-search-buttons-compact">
        {links.map(({ url, name }) => (
          <ActionButton
            key={name}
            variant="primary"
            onClick={() => openInNewTab(url)}
            aria-label={`Open "${label}" on ${name}`}
            title={`Open on ${name}: ${label}`}
          >
            <AppIcon name="search" /> {name}
          </ActionButton>
        ))}
      </div>
    );
  }

  return (
    <div className="song-search-buttons">
      <p className="song-info">
        <strong>Song:</strong>
        <span className="song-name">
          {song.title}
          {song.artist?.trim() ? ` by ${song.artist.trim()}` : ""}
          <AiMusicBadge song={song} />
        </span>
        {note && <span className="song-note">{note}</span>}
      </p>
      {links.length > 0 && (
        <div className="button-group">
          {links.map(({ url, name }) => (
            <ActionButton
              key={name}
              variant="primary"
              onClick={() => openInNewTab(url)}
              aria-label={`Open "${label}" on ${name}`}
            >
              <AppIcon name="search" /> {name}
            </ActionButton>
          ))}
        </div>
      )}
    </div>
  );
};
