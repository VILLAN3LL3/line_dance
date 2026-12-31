import type { CopperKnobFallback } from "../viewmodels/useCopperKnobFallback";
import { CopperKnobDanceCard } from "./CopperKnobDanceCard";

export function CopperKnobFallbackResults({ results }: { results: CopperKnobFallback }) {
  if (!results.visible) return null;

  return (
    <section className="popular" aria-labelledby="copperknob-results-title">
      <header className="popular__header">
        <div>
          <h3 id="copperknob-results-title">Possible dances on CopperKnob</h3>
          <p>Other local search filters do not apply to these suggestions.</p>
        </div>
        <span className="popular__source">Source: CopperKnob</span>
      </header>
      {results.loading && <p role="status">Searching CopperKnob...</p>}
      {results.error && <p role="alert">CopperKnob search is temporarily unavailable.</p>}
      {results.skipped > 0 && (
        <p role="status">{results.skipped} entries could not be identified and were omitted.</p>
      )}
      {!results.loading && !results.error && results.dances.length === 0 && (
        <p>No dances found on CopperKnob.</p>
      )}
      {results.dances.length > 0 && (
        <ul className="popular__grid">
          {results.dances.map((dance) => (
            <CopperKnobDanceCard key={dance.ref} dance={dance} />
          ))}
        </ul>
      )}
    </section>
  );
}
