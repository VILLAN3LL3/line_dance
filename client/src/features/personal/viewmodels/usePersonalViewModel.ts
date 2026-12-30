import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useParams } from "react-router-dom";

import { openInNewTab } from "../../../shared/browser/window";
import { matchesName } from "../../../shared/utils/search";
import {
  buildChoreographyEditPath,
  useChoreographyCardViewModel,
  useCopperKnobPopular,
  useDeleteChoreographyMutation,
  useLearningStatusChoreographiesQuery,
} from "../../choreographies";
import { usePracticeViewModel } from "../../practice";
import { useRepertoireStatisticsViewModel } from "../../statistics";
import { isStatusSection, parsePersonalSection } from "../model/personal-sections";
import { usePersonalSections } from "./usePersonalSections";

/** ViewModel for one section of the personal area, chosen by the route `/personal/:section`. */
export const usePersonalViewModel = () => {
  const { section: sectionName } = useParams();
  const activeId = parsePersonalSection(sectionName);
  const [query, setQuery] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const deleteMutation = useDeleteChoreographyMutation();
  const wishlist = useLearningStatusChoreographiesQuery("wishlist");
  const learned = useLearningStatusChoreographiesQuery("learned");
  const cardViewModel = useChoreographyCardViewModel();
  const practice = usePracticeViewModel(query);
  const statistics = useRepertoireStatisticsViewModel();
  const popular = useCopperKnobPopular(activeId === "dashboard");
  const sections = usePersonalSections();

  const queries = { wishlist, learned };
  const active = activeId !== null && isStatusSection(activeId) ? queries[activeId] : null;

  const deleteChoreography = async (id: number) => {
    if (deleteMutation.isPending) return;
    setActionError(null);
    try {
      await deleteMutation.mutateAsync(id);
      await queryClient.invalidateQueries();
    } catch (error) {
      console.error(error);
      setActionError("Failed to delete choreography");
    }
  };

  return {
    state: {
      /** Null for a name that is no section; the page then redirects to the default one. */
      activeId,
      sections,
      activeSection: sections.find((section) => section.id === activeId) ?? sections[0],
      query,
      choreographies: (active?.data ?? []).filter((dance) => matchesName(dance.name, query)),
      isLoading: active?.isPending ?? false,
      error: actionError ?? (active?.isError ? "Failed to load your dances" : null),
      cardViewModel,
      practice,
      statistics,
      popular,
    },
    actions: {
      setQuery,
      editChoreography: (id: number) => openInNewTab(buildChoreographyEditPath(id)),
      deleteChoreography,
    },
  };
};

export type PersonalViewModel = ReturnType<typeof usePersonalViewModel>;
