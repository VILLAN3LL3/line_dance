import "../../../styles/Practice.css";

import React from "react";

import { EmptyState, ErrorMessage, LoadingState } from "../../../shared/ui";
import { describeConfidence } from "../model/practice-log";
import { PracticeEntryIcon } from "./PracticeEntryIcon";
import type { PracticeHistoryViewModel } from "../viewmodels/usePracticeHistoryViewModel";

interface PracticeHistoryDialogProps {
  danceName: string;
  history: PracticeHistoryViewModel["state"];
  onLoadMore: () => void;
  onClose: () => void;
}

/** The practice log of one dance in a popup, newest practice first. */
export const PracticeHistoryDialog: React.FC<PracticeHistoryDialogProps> = ({
  danceName,
  history,
  onLoadMore,
  onClose,
}) => {
  const titleId = "practice-history-title";

  return (
    <dialog
      open
      className="practice-history-overlay"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") onClose();
      }}
    >
      <div className="practice-history-content">
        <div className="practice-history-header">
          <h4 id={titleId}>Practice history: {danceName}</h4>
          <button type="button" className="btn-secondary btn-small" autoFocus onClick={onClose}>
            Close
          </button>
        </div>
        {history.isLoading && <LoadingState message="Loading the practice history..." />}
        {history.error && <ErrorMessage message={history.error} />}
        {!history.isLoading && !history.error && history.entries.length === 0 && (
          <EmptyState>Nothing logged for this dance yet.</EmptyState>
        )}
        {history.entries.length > 0 && (
          <ul className="practice-history-list">
            {history.entries.map((entry) => (
              <li key={entry.id} className="practice-log-entry">
                <PracticeEntryIcon entry={entry} />
                <span className="practice-log-entry-text">
                  <strong>{entry.practiced_on}</strong>
                  <span>
                    {" · "}
                    {entry.step !== null
                      ? `set to step ${entry.step}`
                      : describeConfidence(entry.confidence)}
                  </span>
                  {entry.song_title && <span> · {entry.song_title}</span>}
                  {entry.note && <span className="practice-log-note"> — {entry.note}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {history.hasMore && (
          <button
            type="button"
            className="btn-secondary btn-small practice-load-more"
            disabled={history.isLoadingMore}
            onClick={onLoadMore}
          >
            {history.isLoadingMore ? "Loading..." : "Load more"}
          </button>
        )}
      </div>
    </dialog>
  );
};
