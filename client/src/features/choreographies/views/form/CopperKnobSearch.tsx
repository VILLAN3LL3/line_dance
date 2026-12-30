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
    return (
      <p>
        Data from <a href={sourceUrl}>CopperKnob</a>.
      </p>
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
      {state.searched && state.results.length === 0 && <p>No dances found.</p>}
      {state.results.length > 0 && (
        <ul>
          {state.results.map((dance) => (
            <li key={dance.ref}>
              <a href={dance.url} target="_blank" rel="noopener noreferrer">
                {dance.title} — CopperKnob
              </a>
              {" · "}
              {dance.choreographer}
              {" · "}
              {dance.level}
              {" · "}
              {dance.music}{" "}
              <button type="button" onClick={() => onSelect(dance)}>
                Use dance
              </button>
            </li>
          ))}
        </ul>
      )}
      <p>
        Existing values are kept. Multiple choreographers must be entered manually. Music is added
        as a single title; check and separate the artist before saving.
      </p>
    </section>
  );
};
