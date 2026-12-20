import React from "react";

import { useOnVisible } from "../../../shared/browser/useOnVisible";
import { AppIcon, EmptyState, ErrorMessage, LoadingState } from "../../../shared/ui";
import { describeConfidence } from "../model/practice-log";
import type { PracticeLogViewModel } from "../viewmodels/usePracticeLogViewModel";
import { PracticeEntryIcon } from "./PracticeEntryIcon";

interface PracticeLogListProps {
  viewModel: PracticeLogViewModel;
}

export const PracticeLogList: React.FC<PracticeLogListProps> = ({ viewModel }) => {
  const { state, actions } = viewModel;
  const loadMoreRef = useOnVisible<HTMLButtonElement>(
    actions.loadMore,
    state.hasMore && !state.isLoadingMore,
  );

  if (state.isLoading) return <LoadingState message="Loading your practice log..." />;
  return (
    <div className="practice-log">
      {state.error && <ErrorMessage message={state.error} />}
      {state.days.length === 0 && !state.error && state.isFiltered && (
        <EmptyState>No practice matches your search.</EmptyState>
      )}
      {state.days.length === 0 && !state.error && !state.isFiltered && (
        <EmptyState>
          Nothing logged yet. Use “Log practice” or the buttons on the back of a card.
        </EmptyState>
      )}
      {state.days.map((day) => (
        <section key={day.date} className="practice-log-day">
          <h3 className="practice-section-title">{day.date}</h3>
          <ul>
            {day.entries.map((entry) => (
              <li key={entry.id} className="practice-log-entry">
                <PracticeEntryIcon entry={entry} />
                <span className="practice-log-entry-text">
                  <strong>{entry.choreography_name}</strong>
                  {entry.step !== null && <span> · set to step {entry.step}</span>}
                  {entry.step === null && <span> · {describeConfidence(entry.confidence)}</span>}
                  {entry.confidence === "unsure" && <span> · repeat on the next two days</span>}
                  {entry.song_title && <span> · {entry.song_title}</span>}
                  {entry.note && <span className="practice-log-note"> — {entry.note}</span>}
                </span>
                <button
                  type="button"
                  className="btn-secondary btn-small"
                  aria-label={`Delete practice of ${entry.choreography_name} on ${entry.practiced_on}`}
                  onClick={() => void actions.removeEntry(entry.id)}
                >
                  <AppIcon name="delete" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {state.hasMore && (
        <button
          ref={loadMoreRef}
          type="button"
          className="btn-secondary btn-small practice-load-more"
          disabled={state.isLoadingMore}
          onClick={actions.loadMore}
        >
          {state.isLoadingMore ? "Loading..." : "Load more"}
        </button>
      )}
    </div>
  );
};
