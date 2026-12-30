import "../../../styles/ChoreographyTable.css";

import React from "react";

import { openInNewTab } from "../../../shared/browser/window";
import { ChoreographyLevelBadge } from "./ChoreographyLevelBadge";
import { ActionButton, AppIcon } from "../../../shared/ui";
import { Choreography } from "../../../types";
import {
  getDefaultSongMusic,
  type SortDirection,
  type SortField,
} from "../model/choreography-table";
import { formatLength } from "../model/song-music";

const getSortIndicator = (activeField: SortField, field: SortField, direction: SortDirection) =>
  activeField === field ? <AppIcon name={direction === "asc" ? "sortAsc" : "sortDesc"} /> : null;

interface ChoreographyTableState {
  sortField: SortField;
  sortDirection: SortDirection;
  sortedChoreographies: Choreography[];
  stepFigureColumns: string[];
  informationCategories: string[];
}

interface ChoreographyTableProps {
  tableState: ChoreographyTableState;
  onToggleSort: (field: SortField) => void;
  onEdit?: (id: number) => void;
  onDelete?: (id: number) => void;
  onSelect?: (id: number) => void;
  isLoading?: boolean;
}

export const ChoreographyTable: React.FC<ChoreographyTableProps> = ({
  tableState,
  onToggleSort,
  onEdit,
  onDelete,
  onSelect,
  isLoading = false,
}) => {
  const {
    sortField,
    sortDirection,
    sortedChoreographies,
    stepFigureColumns,
    informationCategories,
  } = tableState;
  return (
    <div className="choreography-table-wrapper">
      <div className="table-scroll-wrapper">
        <table className="choreography-table">
          <thead>
            <tr>
              <th className="sortable" onClick={() => onToggleSort("name")}>
                Name{getSortIndicator(sortField, "name", sortDirection)}
              </th>
              <th className="sortable" onClick={() => onToggleSort("level")}>
                Level{getSortIndicator(sortField, "level", sortDirection)}
              </th>
              <th className="sortable" onClick={() => onToggleSort("count")}>
                Count{getSortIndicator(sortField, "count", sortDirection)}
              </th>
              <th className="sortable" onClick={() => onToggleSort("wall_count")}>
                Walls{getSortIndicator(sortField, "wall_count", sortDirection)}
              </th>
              <th className="sortable" onClick={() => onToggleSort("creation_year")}>
                Year{getSortIndicator(sortField, "creation_year", sortDirection)}
              </th>
              <th className="sortable" onClick={() => onToggleSort("bpm")}>
                BPM{getSortIndicator(sortField, "bpm", sortDirection)}
              </th>
              <th className="sortable" onClick={() => onToggleSort("genre")}>
                Genre{getSortIndicator(sortField, "genre", sortDirection)}
              </th>
              <th className="sortable" onClick={() => onToggleSort("length")}>
                Length{getSortIndicator(sortField, "length", sortDirection)}
              </th>
              {informationCategories.map((category) => {
                const field: SortField = `information:${category}`;
                return (
                  <th
                    key={category}
                    className="figure-column sortable"
                    onClick={() => onToggleSort(field)}
                  >
                    {category}
                    {getSortIndicator(sortField, field, sortDirection)}
                  </th>
                );
              })}
              {stepFigureColumns.map((figure) => (
                <th key={figure} className="figure-column" title={figure}>
                  {figure}
                </th>
              ))}
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sortedChoreographies.map((choreo) => {
              const music = getDefaultSongMusic(choreo);
              return (
                <tr
                  key={choreo.id}
                  className="choreography-row"
                  onClick={() => onSelect?.(choreo.id)}
                >
                  <td className="name-cell">
                    <strong>{choreo.name}</strong>
                    {choreo.copperknob_source_url && (
                      <>
                        {" "}
                        <a
                          href={choreo.copperknob_source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(event) => event.stopPropagation()}
                        >
                          CopperKnob
                        </a>
                      </>
                    )}
                  </td>
                  <td className="level-cell">
                    <ChoreographyLevelBadge choreography={choreo} />
                  </td>
                  <td>{choreo.count ?? "-"}</td>
                  <td>{choreo.wall_count ?? "-"}</td>
                  <td>{choreo.creation_year ?? "-"}</td>
                  <td>{music.bpm ?? "-"}</td>
                  <td>{music.genre ?? "-"}</td>
                  <td>
                    {music.length_seconds === undefined ? "-" : formatLength(music.length_seconds)}
                  </td>
                  {informationCategories.map((category) => {
                    const hasInformation = (choreo.choreography_information || []).some(
                      (information) => information.category === category,
                    );

                    return (
                      <td
                        key={`${choreo.id}-information-${category}`}
                        className="figure-cell"
                        title={hasInformation ? `${category} information available` : undefined}
                      >
                        {hasInformation && (
                          <>
                            <AppIcon name="check" />
                            <span className="sr-only">Available</span>
                          </>
                        )}
                      </td>
                    );
                  })}
                  {stepFigureColumns.map((figure) => (
                    <td key={`${choreo.id}-${figure}`} className="figure-cell">
                      {choreo.step_figures.includes(figure) && (
                        <>
                          <AppIcon name="check" />
                          <span className="sr-only">Present</span>
                        </>
                      )}
                    </td>
                  ))}
                  <td className="actions-cell">
                    {choreo.step_sheet_link && (
                      <ActionButton
                        onClick={(e) => {
                          e.stopPropagation();
                          if (choreo.step_sheet_link) openInNewTab(choreo.step_sheet_link);
                        }}
                        variant="secondary"
                        className="btn-small"
                        title="Open Step Sheet"
                        aria-label="Open Step Sheet"
                      >
                        <AppIcon name="step" />
                      </ActionButton>
                    )}
                    {choreo.demo_video_url && (
                      <ActionButton
                        onClick={(e) => {
                          e.stopPropagation();
                          if (choreo.demo_video_url) openInNewTab(choreo.demo_video_url);
                        }}
                        variant="secondary"
                        className="btn-small"
                        title="Open Demo Video"
                        aria-label="Open Demo Video"
                      >
                        <AppIcon name="demo" />
                      </ActionButton>
                    )}
                    {choreo.tutorial_video_url && (
                      <ActionButton
                        onClick={(e) => {
                          e.stopPropagation();
                          openInNewTab(choreo.tutorial_video_url || "");
                        }}
                        variant="secondary"
                        className="btn-small"
                        title="Open Tutorial Video"
                        aria-label="Open Tutorial Video"
                      >
                        <AppIcon name="tutorial" />
                      </ActionButton>
                    )}
                    <ActionButton
                      onClick={(e) => {
                        e.stopPropagation();
                        onEdit?.(choreo.id);
                      }}
                      variant="edit"
                      className="btn-small"
                      disabled={isLoading}
                      title="Edit"
                      aria-label="Edit"
                    >
                      <AppIcon name="edit" />
                    </ActionButton>
                    <ActionButton
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete?.(choreo.id);
                      }}
                      variant="secondary"
                      className="btn-small"
                      disabled={isLoading}
                      title="Delete"
                      aria-label="Delete"
                    >
                      <AppIcon name="delete" />
                    </ActionButton>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
