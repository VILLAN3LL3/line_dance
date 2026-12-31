import "../../../styles/CopperKnobPopular.css";

import { AppIcon, LevelBatch } from "../../../shared/ui";
import type { CopperKnobMatchedDance } from "../../../types";

export function CopperKnobDanceCard({
  dance,
  rank,
}: {
  dance: CopperKnobMatchedDance;
  rank?: number;
}) {
  return (
    <li
      className={`popular__card${dance.matches.length === 0 ? " popular__card--not-in-collection" : ""}`}
    >
      {(rank !== undefined || dance.level) && (
        <div className="popular__card-heading">
          {rank !== undefined && <span className="popular__rank">#{rank}</span>}
          {dance.level && <LevelBatch level={dance.level} className="popular__level" />}
        </div>
      )}
      <h4>{dance.title || "Untitled dance"}</h4>
      {dance.choreographer && <p className="popular__detail">{dance.choreographer}</p>}
      {dance.music && <p className="popular__music">{dance.music}</p>}
      <div className="popular__meta">
        {dance.count && <span>{dance.count} counts</span>}
        {dance.wall && <span>{dance.wall} walls</span>}
      </div>
      <div className="popular__actions">
        {dance.matches.length ? (
          dance.matches.map((match) => (
            <a
              className="btn-primary popular__primary"
              key={match.id}
              href={`/choreographies/${match.id}`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`View dance: ${match.name} (ID ${match.id})`}
            >
              <AppIcon name="view" />
              View dance{dance.matches.length > 1 ? ` #${match.id}` : ""}
            </a>
          ))
        ) : (
          <a
            className="btn-primary popular__primary"
            href={`/choreographies/new?copperknobRef=${encodeURIComponent(dance.ref)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <AppIcon name="plus" />
            Add to collection
          </a>
        )}
        <a
          className="popular__source-link"
          href={dance.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          <AppIcon name="step" />
          View on CopperKnob
        </a>
      </div>
    </li>
  );
}
