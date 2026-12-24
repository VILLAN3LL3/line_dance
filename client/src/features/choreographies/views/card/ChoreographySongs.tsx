import React, { useState } from "react";

import { AppIcon } from "../../../../shared/ui";
import type { ChoreographySong } from "../../../../types";
import { splitSongs } from "../../model/choreography-songs";
import { formatSongMusicSummary } from "../../model/song-music";
import { formatSongLabel } from "../../model/song-search";
import { SongSearchButtons } from "../SongSearchButtons";

const MusicSummary: React.FC<{ song: ChoreographySong }> = ({ song }) => {
  const summary = formatSongMusicSummary(song);
  return (
    <>
      {summary && <span className="song-music">{summary}</span>}
      {song.is_ai_music && <span className="badge badge-info song-ai-badge">AI music</span>}
    </>
  );
};

/** The favorite (otherwise first) song prominently, alternatives only when there are any. */
export const ChoreographySongs: React.FC<{ songs: ChoreographySong[] }> = ({ songs }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const { primary, alternatives } = splitSongs(songs);
  if (!primary) return null;

  return (
    <div className="music-section">
      <SongSearchButtons song={primary} />
      <MusicSummary song={primary} />
      {alternatives.length > 0 && (
        <div className="alternative-songs">
          <button
            type="button"
            className="authors-toggle alternative-songs-toggle"
            aria-expanded={isExpanded}
            onClick={(event) => {
              event.stopPropagation();
              setIsExpanded((current) => !current);
            }}
          >
            Alternative songs ({alternatives.length}) <AppIcon name={isExpanded ? "up" : "down"} />
          </button>
          {isExpanded && (
            <ul>
              {alternatives.map((song) => (
                <li key={song.id}>
                  <span className="song-name">{formatSongLabel(song)}</span>
                  {song.note?.trim() && <span className="song-note">{song.note.trim()}</span>}
                  <MusicSummary song={song} />
                  <SongSearchButtons song={song} compact />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
