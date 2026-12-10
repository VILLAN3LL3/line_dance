import { useState } from "react";

import type { Choreography } from "../../../types";
import { useLearningStatusChoreographiesQuery } from "../../choreographies";
import { useLevelsQuery } from "../../metadata";
import { buildPracticeDeck, filterDeckByName } from "../model/practice-deck";
import { buildLogRequest } from "../model/practice-log";
import type { PracticeDraft } from "../model/practice-log";
import { buildMinLevelOptions } from "../model/practice-settings";
import {
  useLogPracticeMutation,
  usePracticeSettingsQuery,
  usePracticeSuggestionsQuery,
  useSavePracticeSettingsMutation,
} from "./usePracticeQueries";

export type CardPractice = Omit<PracticeDraft, "choreographyIds">;

/** The flash card box: learned dances with their practice state, due ones first. */
export const usePracticeDeckViewModel = (query = "") => {
  const learned = useLearningStatusChoreographiesQuery("learned");
  const suggestions = usePracticeSuggestionsQuery();
  const mutation = useLogPracticeMutation();
  const settings = usePracticeSettingsQuery();
  const levels = useLevelsQuery();
  const saveSettings = useSavePracticeSettingsMutation();
  const [showLater, setShowLater] = useState(false);

  const isFiltered = query.trim() !== "";
  const minLevelValue = settings.data?.min_level_value ?? 0;
  const deck = filterDeckByName(
    buildPracticeDeck(learned.data ?? [], suggestions.data ?? [], minLevelValue),
    query,
  );

  const setMinLevelValue = async (value: number) => {
    try {
      await saveSettings.mutateAsync({ min_level_value: value });
    } catch {
      // The failure is shown through `settingsError`.
    }
  };

  const practice = async (choreography: Choreography, draft: CardPractice) => {
    try {
      await mutation.mutateAsync(buildLogRequest({ ...draft, choreographyIds: [choreography.id] }));
    } catch {
      // The failure is shown through `saveError`.
    }
  };

  return {
    state: {
      deck,
      isLoading: learned.isPending || suggestions.isPending || settings.isPending,
      error:
        learned.isError || suggestions.isError || settings.isError
          ? "Failed to load your practice cards"
          : null,
      saveError: mutation.isError ? "Failed to save your practice" : null,
      practicingId: mutation.isPending ? (mutation.variables.choreography_ids[0] ?? null) : null,
      minLevelValue,
      minLevelOptions: buildMinLevelOptions(levels.data ?? [], minLevelValue),
      isSavingSettings: saveSettings.isPending,
      settingsError: saveSettings.isError ? "Failed to save the minimum level" : null,
      isFiltered,
      showLater,
    },
    actions: { practice, setMinLevelValue, toggleLater: () => setShowLater((current) => !current) },
  };
};

export type PracticeDeckViewModel = ReturnType<typeof usePracticeDeckViewModel>;
