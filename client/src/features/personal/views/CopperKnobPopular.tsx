import "../../../styles/CopperKnobPopular.css";

import { useEffect, useRef } from "react";

import { observeIntersection } from "../../../shared/browser/intersection";
import { AppIcon, LevelBatch } from "../../../shared/ui";
import type { CopperKnobPopularViewModel } from "../../choreographies";

function MoreDances({ onShowMore }: { onShowMore: () => void }) {
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!sentinel.current) return;
    return observeIntersection(sentinel.current, onShowMore);
  }, [onShowMore]);
  return (
    <div ref={sentinel} className="popular__more">
      <button type="button" className="btn-secondary" onClick={onShowMore}>
        Show more dances
      </button>
    </div>
  );
}

export function CopperKnobPopular({ viewModel }: { viewModel: CopperKnobPopularViewModel }) {
  const { state, actions } = viewModel;
  if (state.error) return <p role="alert">Could not load CopperKnob popular dances.</p>;
  if (!state.enabled) return null;

  return (
    <section className="popular" aria-labelledby="popular-title">
      <header className="popular__header">
        <div>
          <p className="popular__eyebrow">Discover what&apos;s trending</p>
          <h3 id="popular-title">Most popular on CopperKnob</h3>
          <p>Explore the current top dances and add them to your collection.</p>
        </div>
        <span className="popular__source">Source: CopperKnob</span>
      </header>
      {state.loading && <p role="status">Loading popular dances...</p>}
      {!state.loading && state.dances.length === 0 && <p>No popular dances are available.</p>}
      {state.skipped > 0 && (
        <p role="status">{state.skipped} entries could not be identified and were omitted.</p>
      )}
      <ol className="popular__grid">
        {state.dances.map((dance) => (
          <li
            className={`popular__card${dance.matches.length === 0 ? " popular__card--not-in-collection" : ""}`}
            key={`${dance.rank}-${dance.ref}`}
          >
            <div className="popular__card-heading">
              <span className="popular__rank">#{dance.rank}</span>
              {dance.level && <LevelBatch level={dance.level} className="popular__level" />}
            </div>
            <h4>{dance.title || "Untitled dance"}</h4>
            {dance.choreographer && <p className="popular__detail">{dance.choreographer}</p>}
            {dance.music && <p className="popular__music">{dance.music}</p>}
            <div className="popular__meta">
              {dance.count && <span>{dance.count} counts</span>}
              {dance.wall && <span>{dance.wall} walls</span>}
            </div>
            <div className="popular__actions">
              {dance.matches.length ? (
                dance.matches.map((match) => (
                  <a
                    className="btn-primary popular__primary"
                    key={match.id}
                    href={`/choreographies/${match.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`View dance: ${match.name} (ID ${match.id})`}
                  >
                    <AppIcon name="view" />
                    View dance{dance.matches.length > 1 ? ` #${match.id}` : ""}
                  </a>
                ))
              ) : (
                <a
                  className="btn-primary popular__primary"
                  href={`/choreographies/new?copperknobRef=${encodeURIComponent(dance.ref)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <AppIcon name="plus" />
                  Add to collection
                </a>
              )}
              <a
                className="popular__source-link"
                href={dance.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <AppIcon name="step" />
                View on CopperKnob
              </a>
            </div>
          </li>
        ))}
      </ol>
      {state.hasMore && <MoreDances onShowMore={actions.showMore} />}
    </section>
  );
}
