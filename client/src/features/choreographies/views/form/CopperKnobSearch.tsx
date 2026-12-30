import React from "react";

import type { CopperKnobDance } from "../../../../types";
import type { CopperKnobSearchViewModel } from "../../viewmodels/useCopperKnobSearch";

interface CopperKnobSearchProps {
  viewModel: CopperKnobSearchViewModel;
  sourceUrl?: string;
  onSelect: (dance: CopperKnobDance) => void;
}

export const CopperKnobSearch: React.FC<CopperKnobSearchProps> = ({
  viewModel,
  sourceUrl,
  onSelect,
}) => {
  const { state, actions } = viewModel;
  if (sourceUrl) {
    const selected = state.selected?.url === sourceUrl ? state.selected : null;
    return (
      <>
        <p>
          Data from <a href={sourceUrl}>CopperKnob</a>. Review imported values; fields that could
          not be recognized were left unchanged.
        </p>
        {selected && (
          <details>
            <summary>Original CopperKnob metadata</summary>
            <dl>
              <dt>Title</dt>
              <dd>{selected.title ?? "Unavailable"}</dd>
              <dt>Choreographers and date</dt>
              <dd>{selected.choreographer ?? "Unavailable"}</dd>
              <dt>Count</dt>
              <dd>{selected.count ?? "Unavailable"}</dd>
              <dt>Walls</dt>
              <dd>{selected.wall ?? "Unavailable"}</dd>
              <dt>Level</dt>
              <dd>{selected.level ?? "Unavailable"}</dd>
              <dt>Music</dt>
              <dd>{selected.music ?? "Unavailable"}</dd>
            </dl>
          </details>
        )}
      </>
    );
  }
  if (state.statusError) return <p role="status">CopperKnob is temporarily unavailable.</p>;
  if (!state.enabled) return null;
  return (
    <section aria-label="CopperKnob search">
      <label htmlFor="copperknob-search">Find a dance on CopperKnob</label>
      <input
        id="copperknob-search"
        value={state.query}
        onChange={(event) => actions.setQuery(event.target.value)}
        placeholder="Title, choreographer or music"
      />
      <button
        type="button"
        onClick={actions.search}
        disabled={!state.query.trim() || state.isSearching}
      >
        {state.isSearching ? "Searching..." : "Search CopperKnob"}
      </button>
      {state.error && <p role="alert">CopperKnob search is temporarily unavailable.</p>}
      {state.skipped > 0 && (
        <p role="status">
          {state.skipped} result(s) could not be shown because their source could not be verified.
        </p>
      )}
      {state.searched && state.results.length === 0 && (
        <p>{state.skipped ? "No usable dances found." : "No dances found."}</p>
      )}
      {state.results.length > 0 && (
        <ul>
          {state.results.map((dance) => (
            <li key={dance.ref}>
              <a href={dance.url} target="_blank" rel="noopener noreferrer">
                {dance.title || `Untitled (${dance.ref})`} — CopperKnob
              </a>
              {" · "}
              {dance.choreographer}
              {" · "}
              {dance.level}
              {" · "}
              {dance.music}{" "}
              <button
                type="button"
                onClick={() => {
                  actions.select(dance);
                  onSelect(dance);
                }}
              >
                Use dance
              </button>
            </li>
          ))}
        </ul>
      )}
      <p>
        Existing values are kept. Unrecognized or ambiguous fields must be entered manually; review
        imported values before saving.
      </p>
    </section>
  );
};
