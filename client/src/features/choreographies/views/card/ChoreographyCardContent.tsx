import React from "react";

import { AppIcon, ExternalLink, Tag, TagGroup, YouTubeVideo } from "../../../../shared/ui";
import { InformationCategoryIcon } from "../InformationCategoryIcon";
import { ChoreographerNames } from "./ChoreographerNames";
import { ChoreographySongs } from "./ChoreographySongs";

import type { Choreography, ChoreographyInformation } from "../../../../types";
export interface ChoreographyCardContentProps {
  choreography: Choreography;
  isDetailMode: boolean;
  demoEmbedUrl: string | null;
  tutorialEmbedUrl: string | null;
  onLinkClick: (event: React.MouseEvent<HTMLAnchorElement>) => void;
}

const InfoSection: React.FC<{ information: ChoreographyInformation }> = ({ information }) => (
  <div className="info-section">
    <strong>{information.category}</strong>
    <span className="info-section-text">{information.description}</span>
  </div>
);

export const ChoreographyCardContent: React.FC<ChoreographyCardContentProps> = ({
  choreography,
  isDetailMode,
  demoEmbedUrl,
  tutorialEmbedUrl,
  onLinkClick,
}) => {
  const primaryEmbedUrl = demoEmbedUrl || tutorialEmbedUrl;
  const primaryEmbedLabel = demoEmbedUrl ? "Demo Video:" : "Tutorial Video:";
  const primaryEmbedTitle = demoEmbedUrl
    ? `Demo video for ${choreography.name}`
    : `Tutorial video for ${choreography.name}`;
  const informationCategories = [
    ...new Set((choreography.choreography_information || []).map((item) => item.category)),
  ];
  const informationDescriptionsByCategory = new Map<string, string[]>();
  (choreography.choreography_information || []).forEach(({ category, description }) => {
    const descriptions = informationDescriptionsByCategory.get(category) ?? [];
    if (description.trim()) descriptions.push(description.trim());
    informationDescriptionsByCategory.set(category, descriptions);
  });
  const showStepFigureBadges = !isDetailMode && informationCategories.length > 0;
  const showStepFiguresSection =
    choreography.step_figures.length > 0 || isDetailMode || showStepFigureBadges;
  const showPrimaryEmbed = !isDetailMode && Boolean(primaryEmbedUrl);
  const showDemoLink = !isDetailMode && !showPrimaryEmbed && Boolean(choreography.demo_video_url);
  const showTutorialLink =
    !isDetailMode && !showPrimaryEmbed && Boolean(choreography.tutorial_video_url);
  const showAllEmbeds = isDetailMode && (Boolean(demoEmbedUrl) || Boolean(tutorialEmbedUrl));

  return (
    <>
      <ChoreographerNames key={choreography.id} authors={choreography.authors} />
      {choreography.copperknob_source_url && (
        <p>
          Data from{" "}
          <ExternalLink href={choreography.copperknob_source_url} onClick={onLinkClick}>
            CopperKnob
          </ExternalLink>
        </p>
      )}

      {isDetailMode && <ChoreographySongs songs={choreography.choreography_songs} />}

      {choreography.authors.length > 0 && showStepFiguresSection && (
        <hr className="card-content-divider" aria-hidden="true" />
      )}

      {showStepFiguresSection && (
        <div className="step-figures">
          {choreography.step_figures.length > 0 || showStepFigureBadges ? (
            <TagGroup className="tag-list">
              {choreography.step_figures.map((figure) => (
                <Tag key={figure} value={figure} className="tag-small" />
              ))}
              {showStepFigureBadges &&
                informationCategories.map((category) => (
                  <Tag
                    key={category}
                    value={category}
                    trailingContent={<InformationCategoryIcon category={category} />}
                    className="tag-small"
                    title={
                      informationDescriptionsByCategory.get(category)?.join("\n") ||
                      `Has ${category} information`
                    }
                  />
                ))}
            </TagGroup>
          ) : (
            <span>No step figures</span>
          )}
        </div>
      )}

      {isDetailMode &&
        choreography.choreography_information?.map((information) => (
          <InfoSection
            key={information.id ?? `${information.category}-${information.description}`}
            information={information}
          />
        ))}

      {showPrimaryEmbed && primaryEmbedUrl && (
        <div className="video-embed-block">
          <strong>{primaryEmbedLabel}</strong>
          <YouTubeVideo src={primaryEmbedUrl} title={primaryEmbedTitle} />
        </div>
      )}

      {showDemoLink && choreography.demo_video_url && (
        <ExternalLink
          href={choreography.demo_video_url}
          className="step-sheet-link"
          onClick={onLinkClick}
        >
          <AppIcon name="demo" /> Watch Demo
        </ExternalLink>
      )}

      {showTutorialLink && choreography.tutorial_video_url && (
        <ExternalLink
          href={choreography.tutorial_video_url}
          className="step-sheet-link"
          onClick={onLinkClick}
        >
          <AppIcon name="tutorial" /> Watch Tutorial
        </ExternalLink>
      )}

      {showAllEmbeds && (
        <div className="video-embeds-row">
          {demoEmbedUrl && (
            <div className="video-embed-block">
              <strong>Demo Video:</strong>
              <YouTubeVideo src={demoEmbedUrl} title={`Demo video for ${choreography.name}`} />
            </div>
          )}
          {tutorialEmbedUrl && (
            <div className="video-embed-block">
              <strong>Tutorial Video:</strong>
              <YouTubeVideo
                src={tutorialEmbedUrl}
                title={`Tutorial video for ${choreography.name}`}
              />
            </div>
          )}
        </div>
      )}

      {choreography.tags.length > 0 && (
        <div className="tags">
          <TagGroup className="tag-list">
            {choreography.tags.map((tag) => (
              <Tag key={tag} value={`#${tag}`} className="tag-small" />
            ))}
          </TagGroup>
        </div>
      )}
    </>
  );
};
