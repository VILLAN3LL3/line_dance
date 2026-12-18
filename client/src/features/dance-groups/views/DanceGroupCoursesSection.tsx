import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

import { DanceCourse, Session } from "../../../types";
import { getBerlinTodayIso, getCourseStatus, getCourseStatusLabel } from "../../courses";
import { buildCoursesWithStatus, selectVisibleCourses } from "../model/course-overview";
import { coursePath, editCoursePath, newCoursePath } from "../model/paths";
import { getYouTubePlaylistPageUrl } from "../../../shared/utils/youtube";
import {
  ActionButton,
  ActionMenu,
  ActionGroup,
  CheckboxFilter,
  EmptyState,
  ExternalLink,
  LoadingState,
  Section,
  StatusBadge,
} from "../../../shared/ui";

interface DanceGroupCoursesSectionProps {
  courses: DanceCourse[];
  sessionsByCourseId: Record<number, Session[]>;
  isLoading: boolean;
  readOnly?: boolean;
  parsedGroupId: number;
  onDeleteCourse: (courseId: number) => Promise<void>;
  onExportCoursePdf: (course: DanceCourse) => Promise<void>;
  onExportParticipantPdf: (course: DanceCourse) => Promise<void>;
}

export const DanceGroupCoursesSection: React.FC<DanceGroupCoursesSectionProps> = ({
  courses,
  sessionsByCourseId,
  isLoading,
  readOnly = false,
  parsedGroupId,
  onDeleteCourse,
  onExportCoursePdf,
  onExportParticipantPdf,
}) => {
  const navigate = useNavigate();
  const [showPlannedCourses, setShowPlannedCourses] = useState(false);
  // Archived groups have no running courses, so passed ones are shown until the user chooses otherwise.
  const [passedChoice, setPassedChoice] = useState<boolean | null>(null);
  const showPassedCourses = passedChoice ?? readOnly;

  const berlinTodayIso = getBerlinTodayIso();

  const coursesWithStatus = buildCoursesWithStatus(courses, sessionsByCourseId, berlinTodayIso);
  const filteredCourses = selectVisibleCourses(
    coursesWithStatus,
    showPlannedCourses,
    showPassedCourses,
  );

  let coursesContent: React.ReactNode;
  if (courses.length === 0) {
    coursesContent = <EmptyState>No courses yet</EmptyState>;
  } else if (filteredCourses.length === 0) {
    coursesContent = <EmptyState>No running courses for the selected filters</EmptyState>;
  } else {
    coursesContent = (
      <div className="courses-list">
        {filteredCourses.map((course) => {
          const courseSessions = sessionsByCourseId[course.id] ?? [];
          const courseStatus = getCourseStatus(course, courseSessions, berlinTodayIso);
          const playlistPageUrl = getYouTubePlaylistPageUrl(course.youtube_playlist_url);

          return (
            <div key={course.id} className="course-item">
              <div className="course-info">
                <h4>
                  {course.name && <span>{course.name} </span>}
                  {course.course_id !== null && course.course_id !== undefined && (
                    <span>{course.course_id} </span>
                  )}
                  {course.semester && <span className="course-semester">({course.semester})</span>}
                  <StatusBadge
                    status={courseStatus}
                    className="course-status-badge"
                    statusPrefix="course-status-"
                  >
                    {getCourseStatusLabel(courseStatus)}
                  </StatusBadge>
                </h4>
                {course.start_date && (
                  <p>Started: {new Date(course.start_date).toLocaleDateString()}</p>
                )}
                {course.trainer_name && <p>Trainer: {course.trainer_name}</p>}
                <div className="course-links">
                  {course.youtube_playlist_url && (
                    <ExternalLink href={playlistPageUrl ?? course.youtube_playlist_url}>
                      Link: YouTube
                    </ExternalLink>
                  )}
                  {course.copperknob_list_url && (
                    <ExternalLink href={course.copperknob_list_url}>Link: Copperknob</ExternalLink>
                  )}
                  {course.spotify_playlist_url && (
                    <ExternalLink href={course.spotify_playlist_url}>Link: Spotify</ExternalLink>
                  )}
                </div>
              </div>
              <ActionGroup className="course-actions">
                <ActionMenu
                  label="PDF Export"
                  disabled={isLoading}
                  items={[
                    { label: "Before Course", onSelect: () => void onExportCoursePdf(course) },
                    {
                      label: "After Course",
                      onSelect: () => void onExportParticipantPdf(course),
                    },
                  ]}
                />
                <ActionButton
                  onClick={() => navigate(coursePath(parsedGroupId, course.id))}
                  variant="secondary"
                  disabled={isLoading}
                >
                  {readOnly ? "View Sessions" : "Manage Sessions"}
                </ActionButton>
                {!readOnly && (
                  <>
                    <ActionButton
                      onClick={() => navigate(editCoursePath(parsedGroupId, course.id))}
                      variant="edit"
                      disabled={isLoading}
                    >
                      Edit
                    </ActionButton>
                    <ActionButton
                      onClick={() => onDeleteCourse(course.id)}
                      variant="delete"
                      disabled={isLoading}
                    >
                      Delete
                    </ActionButton>
                  </>
                )}
              </ActionGroup>
            </div>
          );
        })}
      </div>
    );
  }

  const sectionActions = (
    <div className="course-header-controls">
      <CheckboxFilter
        checked={showPlannedCourses}
        onChange={setShowPlannedCourses}
        disabled={isLoading}
      >
        Planned
      </CheckboxFilter>
      <CheckboxFilter checked={showPassedCourses} onChange={setPassedChoice} disabled={isLoading}>
        Passed
      </CheckboxFilter>
      {!readOnly && (
        <ActionButton
          variant="primary"
          onClick={() => navigate(newCoursePath(parsedGroupId))}
          disabled={isLoading}
        >
          + New Course
        </ActionButton>
      )}
    </div>
  );

  return (
    <Section title="Dance Courses" actions={sectionActions}>
      {isLoading && <LoadingState />}
      {coursesContent}
    </Section>
  );
};
