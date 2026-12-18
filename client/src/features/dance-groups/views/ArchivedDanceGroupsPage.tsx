import "../../../styles/DanceGroupsAdmin.css";

import React from "react";

import {
  ActionButton,
  ActionGroup,
  EmptyState,
  ErrorMessage,
  LoadingState,
} from "../../../shared/ui";
import { useArchivedDanceGroupsViewModel } from "../viewmodels/useArchivedDanceGroupsViewModel";

export const ArchivedDanceGroupsPage: React.FC = () => {
  const { state, actions } = useArchivedDanceGroupsViewModel();
  const { isLoading } = state;

  return (
    <div className="dance-groups-admin">
      <header className="admin-header">
        <h1>Archived Dance Groups</h1>
      </header>

      {state.error && <ErrorMessage message={state.error} />}

      <div className="groups-list-view">
        {isLoading && <LoadingState message="Loading archived dance groups..." />}

        {state.groups.length === 0 ? (
          <EmptyState>No archived dance groups.</EmptyState>
        ) : (
          <div className="groups-container">
            {state.groups.map((group) => (
              <div key={group.id} className="group-card">
                <div className="group-header">
                  <h3 className="group-name">{group.name}</h3>
                  <span className="group-id-badge">Group #{group.id}</span>
                </div>
                <div className="group-content">
                  <p className="group-summary">
                    Archived on {new Date(group.archived_at ?? "").toLocaleDateString()}. Courses
                    and sessions are read-only until the group is reactivated.
                  </p>
                </div>
                <ActionGroup className="group-actions">
                  <ActionButton
                    onClick={() => actions.openGroup(group.id)}
                    variant="secondary"
                    disabled={isLoading}
                  >
                    View Details
                  </ActionButton>
                  <ActionButton
                    onClick={() => void actions.reactivate(group.id)}
                    variant="primary"
                    disabled={isLoading}
                    aria-label={`Reactivate ${group.name}`}
                  >
                    Reactivate
                  </ActionButton>
                </ActionGroup>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ArchivedDanceGroupsPage;
