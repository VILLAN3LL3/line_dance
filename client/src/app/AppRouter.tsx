import "../styles/AppRouter.css";

import React, { useState } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";

import {
  ChoreographyCreatePage,
  ChoreographyDetailPage,
  ChoreographySearchPage,
} from "../features/choreographies";
import { ChoreographersPage } from "../features/choreographers";
import { PERSONAL_PATH, PersonalPage } from "../features/personal";
import { StepFigureHierarchyAdmin } from "../features/step-figures";
import { CourseDetailPage, CourseFormPage } from "../features/courses";
import {
  ArchivedDanceGroupsPage,
  DanceGroupDetail,
  DanceGroupsAdmin,
} from "../features/dance-groups/pages";
import {
  ARCHIVED_DANCE_GROUPS_PATH,
  DANCE_GROUPS_PATH,
  NEW_DANCE_GROUP_PATH,
  coursePath,
  danceGroupPath,
  editCoursePath,
  newCoursePath,
} from "../features/dance-groups";
import { AppIcon, ExternalLink } from "../shared/ui";
import { TrainersPage } from "../features/trainers";
import { GlobalApiErrorNotice } from "./GlobalApiErrorNotice";
import { PersonalSidebarMenu } from "./PersonalSidebarMenu";

export const AppRouter: React.FC = () => {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(true);
  const swaggerDocsUrl = "http://localhost:3001/api/docs";
  const isStepFiguresRoute = location.pathname.startsWith("/admin/step-figures");
  const isPersonalRoute = location.pathname.startsWith(PERSONAL_PATH);
  const isChoreographersRoute = location.pathname.startsWith("/choreographers");
  const isDanceGroupsRoute = location.pathname.startsWith(DANCE_GROUPS_PATH);
  const isArchivedGroupsRoute = location.pathname.startsWith(ARCHIVED_DANCE_GROUPS_PATH);

  const closeMobile = () => {
    if (window.innerWidth < 768) setIsOpen(false);
  };

  return (
    <div className={`app-router${isOpen ? " sidebar-is-open" : ""}`}>
      {/* Mobile-only top bar */}
      <div className="mobile-header">
        <button
          className="sidebar-toggle"
          onClick={() => setIsOpen((o) => !o)}
          aria-label={isOpen ? "Close menu" : "Open menu"}
          aria-expanded={isOpen}
        >
          <AppIcon name={isOpen ? "close" : "menu"} />
        </button>
        <Link to="/" className="mobile-title-link" onClick={closeMobile}>
          <h1 className="nav-title">💃 Line Dance</h1>
        </Link>
      </div>

      {/* Backdrop for mobile */}
      {isOpen && (
        <div className="sidebar-overlay" onClick={() => setIsOpen(false)} aria-hidden="true" />
      )}

      <aside className={`sidebar${isOpen ? " sidebar--open" : ""}`} aria-label="Main navigation">
        <div className="sidebar-header">
          <button
            className="sidebar-toggle"
            onClick={() => setIsOpen((o) => !o)}
            aria-label={isOpen ? "Collapse menu" : "Expand menu"}
            aria-expanded={isOpen}
          >
            <AppIcon name="menu" />
          </button>
          <Link to="/" className="sidebar-title-link" aria-label="Line Dance Home">
            <h1 className="nav-title">💃 Line Dance</h1>
          </Link>
        </div>

        <nav>
          <ul className="sidebar-links">
            <li>
              <Link
                to="/"
                className={`sidebar-link${location.pathname === "/" ? " active" : ""}`}
                title="Choreographies"
                onClick={closeMobile}
              >
                <span className="sidebar-icon">
                  <AppIcon name="choreographies" />
                </span>
                <span className="sidebar-label">Choreographies</span>
              </Link>
            </li>
            <li>
              <Link
                to="/choreographers"
                className={`sidebar-link${isChoreographersRoute ? " active" : ""}`}
                title="Choreographers"
                onClick={closeMobile}
              >
                <span className="sidebar-icon">
                  <AppIcon name="choreographers" />
                </span>
                <span className="sidebar-label">Choreographers</span>
              </Link>
            </li>
            <li>
              <Link
                to={PERSONAL_PATH}
                className={`sidebar-link${isPersonalRoute ? " active" : ""}`}
                title="Personal"
                onClick={closeMobile}
              >
                <span className="sidebar-icon">
                  <AppIcon name="personal" />
                </span>
                <span className="sidebar-label">Personal</span>
              </Link>
              {isPersonalRoute && (
                <PersonalSidebarMenu activePath={location.pathname} onNavigate={closeMobile} />
              )}
            </li>
            <li>
              <Link
                to={DANCE_GROUPS_PATH}
                className={`sidebar-link${
                  isDanceGroupsRoute && !isArchivedGroupsRoute ? " active" : ""
                }`}
                title="Dance Groups"
                onClick={closeMobile}
              >
                <span className="sidebar-icon">
                  <AppIcon name="groups" />
                </span>
                <span className="sidebar-label">Dance Groups</span>
              </Link>
              {isDanceGroupsRoute && (
                <ul className="sidebar-sublinks" aria-label="Dance Groups">
                  <li>
                    <Link
                      to={ARCHIVED_DANCE_GROUPS_PATH}
                      className={`sidebar-link sidebar-sublink${
                        isArchivedGroupsRoute ? " active" : ""
                      }`}
                      title="Archived Dance Groups"
                      aria-current={isArchivedGroupsRoute ? "page" : undefined}
                      onClick={closeMobile}
                    >
                      <span className="sidebar-icon" aria-hidden="true">
                        <AppIcon name="archive" />
                      </span>
                      <span className="sidebar-label">Archive</span>
                    </Link>
                  </li>
                </ul>
              )}
            </li>
            <li>
              <Link
                to="/admin/step-figures"
                className={`sidebar-link${isStepFiguresRoute ? " active" : ""}`}
                title="Step Figures"
                onClick={closeMobile}
              >
                <span className="sidebar-icon">
                  <AppIcon name="step" />
                </span>
                <span className="sidebar-label">Step Figures</span>
              </Link>
            </li>
            <li>
              <Link
                to="/trainers"
                className={`sidebar-link${
                  location.pathname.startsWith("/trainers") ? " active" : ""
                }`}
                title="Trainers"
                onClick={closeMobile}
              >
                <span className="sidebar-icon">
                  <AppIcon name="trainers" />
                </span>
                <span className="sidebar-label">Trainers</span>
              </Link>
            </li>
          </ul>
        </nav>

        <div className="sidebar-footer">
          <ExternalLink
            href={swaggerDocsUrl}
            className="sidebar-link"
            title="API Docs"
            aria-label="Open API documentation"
          >
            <span className="sidebar-icon">
              <AppIcon name="info" />
            </span>
            <span className="sidebar-label">API Docs</span>
          </ExternalLink>
        </div>
      </aside>

      <main className="router-content">
        <GlobalApiErrorNotice />
        <Routes>
          <Route path="/" element={<ChoreographySearchPage />} />
          <Route path="/choreographies/new" element={<ChoreographyCreatePage />} />
          <Route path="/choreographies/:id" element={<ChoreographyDetailPage />} />
          <Route path="/choreographies/:id/edit" element={<ChoreographyDetailPage />} />
          <Route path="/choreographers" element={<ChoreographersPage />} />
          <Route path="/personal" element={<Navigate to="/personal/dashboard" replace />} />
          <Route path="/personal/:section" element={<PersonalPage />} />
          <Route path="/admin" element={<Navigate to={DANCE_GROUPS_PATH} replace />} />
          <Route path={DANCE_GROUPS_PATH} element={<DanceGroupsAdmin mode="list" />} />
          <Route path="/admin/step-figures" element={<StepFigureHierarchyAdmin />} />
          <Route path={NEW_DANCE_GROUP_PATH} element={<DanceGroupsAdmin mode="create" />} />
          <Route path={ARCHIVED_DANCE_GROUPS_PATH} element={<ArchivedDanceGroupsPage />} />
          <Route path={danceGroupPath(":groupId")} element={<DanceGroupDetail />} />
          <Route path={newCoursePath(":groupId")} element={<CourseFormPage />} />
          <Route path={editCoursePath(":groupId", ":courseId")} element={<CourseFormPage />} />
          <Route path={coursePath(":groupId", ":courseId")} element={<CourseDetailPage />} />
          <Route path="/trainers" element={<TrainersPage />} />
        </Routes>
      </main>
    </div>
  );
};
