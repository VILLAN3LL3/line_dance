import "../../../styles/App.css";
import "../../../styles/PersonalDashboard.css";

import React from "react";
import { Navigate } from "react-router-dom";

import { AppIcon, confirmAction, EmptyState, ErrorMessage, LoadingState } from "../../../shared/ui";
import { ChoreographyCard } from "../../choreographies";
import {
  PracticeDeck,
  PracticeLogList,
  PracticeMinLevelSelect,
  QuickLogPanel,
} from "../../practice";
import { RepertoireDashboard } from "../../statistics";
import {
  DEFAULT_PERSONAL_SECTION,
  PERSONAL_PATH,
  describeSection,
  isSearchableSection,
  isStatusSection,
} from "../model/personal-sections";
import { usePersonalViewModel } from "../viewmodels/usePersonalViewModel";
import { CopperKnobPopular } from "./CopperKnobPopular";

const PersonalPage: React.FC = () => {
  const { state, actions } = usePersonalViewModel();
  const { activeId, activeSection, choreographies, isLoading, error } = state;
  const splitDashboard =
    activeId === "dashboard" && (state.popular.state.enabled || state.popular.state.error);

  const handleDelete = (id: number) => {
    if (!confirmAction("Are you sure you want to delete this choreography?")) return;
    void actions.deleteChoreography(id);
  };

  if (activeId === null) {
    return <Navigate to={`${PERSONAL_PATH}/${DEFAULT_PERSONAL_SECTION}`} replace />;
  }

  let content: React.ReactNode;
  if (activeId === "practice") {
    content = (
      <>
        <QuickLogPanel viewModel={state.practice.quickLog} />
        <PracticeDeck
          viewModel={state.practice.deck}
          cardViewModel={state.cardViewModel}
          onEdit={actions.editChoreography}
          onDelete={handleDelete}
        />
      </>
    );
  } else if (activeId === "dashboard") {
    content = (
      <div className="personal-dashboard">
        <div
          className="personal-dashboard__panel"
          role={splitDashboard ? "region" : undefined}
          aria-label={splitDashboard ? "Repertoire statistics" : undefined}
          tabIndex={splitDashboard ? 0 : undefined}
        >
          <RepertoireDashboard viewModel={state.statistics} />
        </div>
        {splitDashboard && (
          <div
            className="personal-dashboard__panel"
            role="region"
            aria-label="CopperKnob popular dances"
            tabIndex={0}
          >
            <CopperKnobPopular viewModel={state.popular} />
          </div>
        )}
      </div>
    );
  } else if (activeId === "log") {
    content = <PracticeLogList viewModel={state.practice.log} />;
  } else if (isLoading) {
    content = <LoadingState message="Loading your dances..." />;
  } else if (choreographies.length === 0 && state.query.trim() !== "") {
    content = <EmptyState>No dance matches your search.</EmptyState>;
  } else if (choreographies.length === 0) {
    content = <EmptyState>{activeSection.emptyMessage}</EmptyState>;
  } else {
    content = (
      <div className="choreographies-grid">
        {choreographies.map((choreography) => (
          <ChoreographyCard
            key={choreography.id}
            choreography={choreography}
            cardViewModel={state.cardViewModel}
            onEdit={actions.editChoreography}
            onDelete={handleDelete}
          />
        ))}
      </div>
    );
  }

  return (
    <div className={`app${splitDashboard ? " app--split-dashboard" : ""}`}>
      <header className="app-header">
        <h2>Personal</h2>
      </header>

      {error && (isStatusSection(activeId) || activeId === "practice") && (
        <ErrorMessage message={error} />
      )}

      <div className={`list-view${splitDashboard ? " list-view--split-dashboard" : ""}`}>
        <h3 id="personal-section-title" className="personal-section-title">
          <AppIcon name={activeSection.id} /> {describeSection(activeSection)}
        </h3>

        {isSearchableSection(activeId) && (
          <div className="personal-toolbar">
            <input
              type="search"
              className="personal-search"
              placeholder="Search dances by name"
              aria-label="Search dances by name"
              value={state.query}
              onChange={(event) => actions.setQuery(event.target.value)}
            />
            {activeId === "practice" && <PracticeMinLevelSelect viewModel={state.practice.deck} />}
          </div>
        )}

        <section
          aria-labelledby="personal-section-title"
          className={splitDashboard ? "personal-dashboard-section" : undefined}
        >
          {content}
        </section>
      </div>
    </div>
  );
};

export default PersonalPage;
