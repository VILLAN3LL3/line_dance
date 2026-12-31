import "../../../styles/CopperKnobPopular.css";

import { useEffect, useRef } from "react";

import { observeIntersection } from "../../../shared/browser/intersection";
import { CopperKnobDanceCard, type CopperKnobPopularViewModel } from "../../choreographies";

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
          <CopperKnobDanceCard key={`${dance.rank}-${dance.ref}`} dance={dance} rank={dance.rank} />
        ))}
      </ol>
      {state.hasMore && <MoreDances onShowMore={actions.showMore} />}
    </section>
  );
}
