import "../../../styles/DanceGroupDetail.css";

import React from "react";

import { ActionButton, BackButton, confirmAction, ErrorMessage } from "../../../shared/ui";
import { ARCHIVE_BLOCKED_HINT, ARCHIVE_CONFIRMATION } from "../model/archive";
import { useDanceGroupDetailViewModel } from "../viewmodels/useDanceGroupDetailViewModel";
import { DanceGroupCoursesSection } from "./DanceGroupCoursesSection";
import { DanceGroupLearnedSection } from "./DanceGroupLearnedSection";
import { DanceGroupLevelsSection } from "./DanceGroupLevelsSection";

const DanceGroupDetail: React.FC = () => {
  const { state, actions } = useDanceGroupDetailViewModel();

  const handleArchive = () => {
    if (confirmAction(ARCHIVE_CONFIRMATION)) void actions.archiveGroup();
  };

  const handleDeleteCourse = async (courseId: number) => {
    if (!confirmAction("Are you sure you want to delete this course and all related sessions?")) {
      return;
    }
    await actions.deleteCourse(courseId);
  };

  return (
    <div className="dance-group-detail">
      <div className="detail-header">
        <BackButton className="btn-back btn-header" onClick={actions.backToGroups}>
          {state.isArchived ? "Back to Archive" : "Back to Groups"}
        </BackButton>
        <h2>{state.groupName ?? "Dance Group"}</h2>
        {state.isArchived && <span className="group-id-badge">Archived</span>}
        {state.isArchived ? (
          <ActionButton
            className="btn-header"
            onClick={() => void actions.reactivateGroup()}
            disabled={state.isLoading}
          >
            Reactivate
          </ActionButton>
        ) : (
          <ActionButton
            className="btn-header"
            onClick={handleArchive}
            disabled={state.isLoading || !state.canArchive}
            title={state.canArchive ? "Archive this dance group" : ARCHIVE_BLOCKED_HINT}
          >
            Archive
          </ActionButton>
        )}
      </div>

      {state.isArchived && (
        <p className="level-hint">
          This dance group is archived. It, its courses and sessions are read-only.
        </p>
      )}

      {state.error && <ErrorMessage message={state.error} />}

      <div className="detail-content">
        <DanceGroupCoursesSection
          courses={state.courses}
          sessionsByCourseId={state.sessionsByCourseId}
          isLoading={state.isLoading}
          readOnly={state.isArchived}
          parsedGroupId={state.groupId}
          onDeleteCourse={handleDeleteCourse}
          onExportCoursePdf={actions.exportCoursePdf}
          onExportParticipantPdf={actions.exportParticipantPdf}
        />

        <DanceGroupLevelsSection
          maxGroupLevelValue={state.maxGroupLevelValue}
          levelOptions={state.levelOptions}
          isLoading={state.isLoading}
          readOnly={state.isArchived}
          onMaxGroupLevelValueChange={actions.changeMaxGroupLevel}
        />

        <DanceGroupLearnedSection
          learnedChoreographies={state.learnedChoreographies}
          choreographies={state.choreographies}
          stepFigureSuggestions={state.stepFigureSuggestions}
          maxGroupLevelValue={state.maxGroupLevelValue}
          groupName={state.groupName ?? "this group"}
          isLoading={state.isLoading}
          readOnly={state.isArchived}
          baseStepFigures={state.baseStepFigures}
          allStepFigures={state.allStepFigures}
          onBaseStepFiguresChange={actions.changeBaseStepFigures}
        />
      </div>
    </div>
  );
};

export default DanceGroupDetail;
