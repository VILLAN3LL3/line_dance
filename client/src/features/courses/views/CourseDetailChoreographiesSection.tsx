import React, { useEffect, useState } from "react";

import { addWindowEventListener } from "../../../shared/browser/window";
import {
  ChoreographyCard,
  ChoreographyLevelBadge,
  type ChoreographyCardViewModel,
} from "../../choreographies";
import { ActionButton, EmptyState, LevelBatch, Section } from "../../../shared/ui";
import { SessionSongSelect } from "./SessionSongSelect";

import type { Choreography, Session, SessionChoreography } from "../../../types";

type CourseDetailChoreographiesSectionProps = {
  selectedSession: Session;
  isLoading: boolean;
  readOnly?: boolean;
  selectedChoreographyId: string;
  selectedChoreographyQuery: string;
  selectableChoreographies: Choreography[];
  sessionChoreographies: SessionChoreography[];
  availableChoreographies: Choreography[];
  cardViewModel: ChoreographyCardViewModel;
  getChoreographyOptionLabel: (choreography: Choreography) => string;
  onChoreographyInputChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onAddChoreography: (event: React.SyntheticEvent<HTMLFormElement>) => void;
  onRemoveChoreography: (choreographyId: number) => void;
  onEditChoreography: (choreographyId: number) => void;
  onChooseSong: (sessionChoreographyId: number, songId: number | null) => void;
  onDeleteChoreography: (choreographyId: number) => void;
};

const CourseDetailChoreographiesSection: React.FC<CourseDetailChoreographiesSectionProps> = ({
  selectedSession,
  isLoading,
  readOnly = false,
  selectedChoreographyId,
  selectedChoreographyQuery,
  selectableChoreographies,
  sessionChoreographies,
  availableChoreographies,
  cardViewModel,
  getChoreographyOptionLabel,
  onChoreographyInputChange,
  onAddChoreography,
  onRemoveChoreography,
  onEditChoreography,
  onChooseSong,
  onDeleteChoreography,
}) => {
  const [overlayChoreographyId, setOverlayChoreographyId] = useState<number | null>(null);

  const overlayChoreography =
    overlayChoreographyId === null
      ? null
      : (availableChoreographies.find((item) => item.id === overlayChoreographyId) ?? null);

  const isOverlayChoreographyInSession =
    overlayChoreographyId !== null &&
    sessionChoreographies.some((item) => item.choreography_id === overlayChoreographyId);

  const visibleOverlayChoreography = isOverlayChoreographyInSession ? overlayChoreography : null;

  useEffect(() => {
    if (overlayChoreographyId === null) {
      return;
    }

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOverlayChoreographyId(null);
      }
    };

    return addWindowEventListener("keydown", handleEscape);
  }, [overlayChoreographyId]);

  return (
    <Section
      title={`Choreographies for ${new Date(selectedSession.session_date).toLocaleDateString()}`}
    >
      {!readOnly && (
        <form onSubmit={onAddChoreography} className="choreo-form">
          <div className="choreo-autocomplete">
            <input
              type="text"
              value={selectedChoreographyQuery}
              onChange={onChoreographyInputChange}
              list="session-choreography-options"
              placeholder="Search choreography by name..."
              className="choreo-autocomplete-input"
              disabled={isLoading}
            />
            <datalist id="session-choreography-options">
              {selectableChoreographies.map((choreography) => (
                <option key={choreography.id} value={getChoreographyOptionLabel(choreography)} />
              ))}
            </datalist>
          </div>
          <ActionButton
            type="submit"
            variant="primary"
            disabled={isLoading || !selectedChoreographyId}
          >
            + Add to Session
          </ActionButton>
        </form>
      )}

      {!readOnly && !isLoading && selectableChoreographies.length === 0 && (
        <p className="choreo-autocomplete-hint">All choreographies are already in this session.</p>
      )}

      {!readOnly && !isLoading && selectableChoreographies.length > 0 && (
        <p className="choreo-autocomplete-hint">
          Start typing to autocomplete a choreography name.
        </p>
      )}

      {sessionChoreographies.length === 0 ? (
        <EmptyState>No choreographies in this session yet</EmptyState>
      ) : (
        <div className="choreographies-list">
          {sessionChoreographies.map((sessionChoreography) => {
            const choreography = availableChoreographies.find(
              (item) => item.id === sessionChoreography.choreography_id,
            );

            return (
              <div key={sessionChoreography.id} className="choreography-item">
                {choreography ? (
                  <button
                    type="button"
                    className="choreo-preview-trigger"
                    onClick={() => setOverlayChoreographyId(choreography.id)}
                    aria-label={`Open choreography card for ${choreography.name}`}
                  >
                    <div className="choreo-info">
                      <h4>{choreography.name}</h4>
                      <ChoreographyLevelBadge choreography={choreography} />
                    </div>
                  </button>
                ) : (
                  <div className="choreo-info">
                    <h4>Unknown choreography</h4>
                    <LevelBatch level="UNKNOWN" />
                  </div>
                )}
                {choreography?.copperknob_source_url && (
                  <a
                    href={choreography.copperknob_source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Source: CopperKnob
                  </a>
                )}
                <span
                  className="session-dance-status"
                  aria-label={
                    sessionChoreography.is_new
                      ? "Newly learned"
                      : `Repetition ${sessionChoreography.repetition_number}`
                  }
                >
                  {sessionChoreography.is_new
                    ? "New"
                    : `Repeat ${sessionChoreography.repetition_number}`}
                </span>
                {choreography && (
                  <SessionSongSelect
                    choreographyName={choreography.name}
                    songs={choreography.choreography_songs}
                    songId={sessionChoreography.song_id}
                    disabled={isLoading || readOnly}
                    onChange={(songId) => onChooseSong(sessionChoreography.id, songId)}
                  />
                )}
                {!readOnly && (
                  <ActionButton
                    onClick={() => onRemoveChoreography(sessionChoreography.choreography_id)}
                    variant="delete"
                    disabled={isLoading}
                  >
                    Remove
                  </ActionButton>
                )}
              </div>
            );
          })}
        </div>
      )}

      {visibleOverlayChoreography && (
        <dialog
          open
          className="choreography-overlay"
          aria-label={`Choreography details: ${visibleOverlayChoreography.name}`}
        >
          <div className="choreography-overlay-content">
            <div className="choreography-overlay-header">
              <h4>Choreography Card</h4>
              <ActionButton variant="secondary" onClick={() => setOverlayChoreographyId(null)}>
                Close
              </ActionButton>
            </div>
            <ChoreographyCard
              choreography={visibleOverlayChoreography}
              cardViewModel={cardViewModel}
              onEdit={onEditChoreography}
              onDelete={onDeleteChoreography}
            />
          </div>
        </dialog>
      )}
    </Section>
  );
};

export default CourseDetailChoreographiesSection;
