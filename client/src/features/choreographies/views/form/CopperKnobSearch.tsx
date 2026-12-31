import React from "react";

import { AppIcon, LevelBatch } from "../../../../shared/ui";
import type { CopperKnobDance } from "../../../../types";
import type { CopperKnobSearchViewModel } from "../../viewmodels/useCopperKnobSearch";

interface CopperKnobSearchProps {
  viewModel: CopperKnobSearchViewModel;
  sourceUrl?: string;
  onSelect: (dance: CopperKnobDance) => void;
}

const SEARCH_TYPE_OPTIONS = [
  { value: "all", label: "All" },
  { value: "title", label: "Title" },
  { value: "choreographer", label: "Choreographer" },
  { value: "music", label: "Music" },
  { value: "ref", label: "Ref" },
] as const;

export const CopperKnobSearch: React.FC<CopperKnobSearchProps> = ({
  viewModel,
  sourceUrl,
  onSelect,
}) => {
  const { state, actions } = viewModel;
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  if (sourceUrl) {
    const selected = state.selected?.url === sourceUrl ? state.selected : null;
    return (
      <section className="copperknob-import" aria-label="CopperKnob import">
        <div className="copperknob-import__header">
          <span className="copperknob-import__icon">
            <AppIcon name="info" />
          </span>
          <div>
            <p className="copperknob-import__title">
              Data from <a href={sourceUrl}>CopperKnob</a>
            </p>
            <p className="copperknob-import__hint">
              Review imported values; fields that could not be recognized were left unchanged.
            </p>
          </div>
        </div>
        {selected && (
          <details className="copperknob-import__details">
            <summary>
              Original CopperKnob metadata
              <AppIcon name="down" />
            </summary>
            <dl className="copperknob-import__metadata">
              <div className="copperknob-import__metadata-wide">
                <dt>Title</dt>
                <dd>{selected.title ?? "Unavailable"}</dd>
              </div>
              <div className="copperknob-import__metadata-wide">
                <dt>Choreographers and date</dt>
                <dd>{selected.choreographer ?? "Unavailable"}</dd>
              </div>
              <div>
                <dt>Count</dt>
                <dd>{selected.count ?? "Unavailable"}</dd>
              </div>
              <div>
                <dt>Walls</dt>
                <dd>{selected.wall ?? "Unavailable"}</dd>
              </div>
              <div>
                <dt>Level</dt>
                <dd>{selected.level ?? "Unavailable"}</dd>
              </div>
              <div className="copperknob-import__metadata-wide">
                <dt>Music</dt>
                <dd>{selected.music ?? "Unavailable"}</dd>
              </div>
            </dl>
          </details>
        )}
      </section>
    );
  }
  if (state.statusError) return <p role="status">CopperKnob is temporarily unavailable.</p>;
  if (!state.enabled) return null;
  const showResults = state.resultsOpen && state.results.length > 0;
  return (
    <section
      className="copperknob-search"
      aria-label="CopperKnob search"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) actions.closeResults();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && showResults) {
          event.preventDefault();
          event.stopPropagation();
          searchInputRef.current?.focus();
          actions.closeResults();
        }
      }}
    >
      <label className="copperknob-search__label" htmlFor="copperknob-search">
        Find a dance on CopperKnob
      </label>
      <div className="copperknob-search__controls">
        <div className="copperknob-search__field">
          <div className="copperknob-search__input-wrap">
            <AppIcon name="search" />
            <input
              id="copperknob-search"
              ref={searchInputRef}
              type="search"
              value={state.query}
              onChange={(event) => actions.setQuery(event.target.value)}
              onFocus={actions.openResults}
              onClick={actions.openResults}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  if (state.query.trim() && !state.isSearching) actions.search();
                }
              }}
              placeholder={
                state.type === "ref" ? "CopperKnob reference" : "Title, choreographer or music"
              }
              autoComplete="off"
            />
          </div>
          {showResults && (
            <div className="copperknob-search__dropdown">
              <div className="copperknob-search__dropdown-heading" aria-live="polite">
                {state.results.length} {state.results.length === 1 ? "result" : "results"}
                <span>Select a dance to import</span>
              </div>
              <ul className="copperknob-search__results" aria-label="CopperKnob search results">
                {state.results.map((dance) => (
                  <li key={dance.ref}>
                    <button
                      type="button"
                      className="copperknob-search__result"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        actions.select(dance);
                        onSelect(dance);
                      }}
                    >
                      <span className="copperknob-search__result-title">
                        {dance.title || `Untitled (${dance.ref})`}
                      </span>
                      {dance.choreographer && (
                        <span className="copperknob-search__result-detail">
                          <AppIcon name="choreographers" /> {dance.choreographer}
                        </span>
                      )}
                      {dance.music && (
                        <span className="copperknob-search__result-detail">
                          <AppIcon name="music" /> {dance.music}
                        </span>
                      )}
                      {dance.level && (
                        <LevelBatch
                          level={dance.level}
                          className="copperknob-search__result-level"
                        />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <button
          type="button"
          className="btn-primary copperknob-search__submit"
          onClick={() => {
            searchInputRef.current?.focus();
            actions.search();
          }}
          disabled={!state.query.trim() || state.isSearching}
        >
          {state.isSearching ? "Searching..." : "Search CopperKnob"}
        </button>
      </div>
      <div className="copperknob-search__filter" role="radiogroup" aria-label="Search in">
        {SEARCH_TYPE_OPTIONS.map((option) => (
          <label key={option.value} className="copperknob-search__filter-option">
            <input
              type="radio"
              name="copperknob-search-type"
              value={option.value}
              checked={state.type === option.value}
              onChange={() => actions.setType(option.value)}
            />
            {option.label}
          </label>
        ))}
      </div>
      {state.errorMessage && <p role="alert">{state.errorMessage}</p>}
      {state.skipped > 0 && (
        <p role="status">
          {state.skipped} result(s) could not be shown because their source could not be verified.
        </p>
      )}
      {state.searched && state.results.length === 0 && (
        <p>{state.skipped ? "No usable dances found." : "No dances found."}</p>
      )}
      <p className="copperknob-search__hint">
        Existing values are kept. Unrecognized or ambiguous fields must be entered manually; review
        imported values before saving.
      </p>
    </section>
  );
};
