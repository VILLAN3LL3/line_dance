import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

import type { ChoreographyFormData, CopperKnobDance } from "../../../types";
import { createChoreography } from "../api";
import { choreographyKeys } from "../queryKeys";
import { useChoreographyFormViewModel } from "./useChoreographyFormViewModel";
import { useSaveWithDuplicateCheck } from "./useSaveWithDuplicateCheck";

/** ViewModel for the "add choreography" page. */
export const useChoreographyCreateViewModel = (prefill?: {
  initialData?: ChoreographyFormData;
  dance?: CopperKnobDance;
}) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [initial] = useState(prefill);

  const saveFlow = useSaveWithDuplicateCheck({
    save: async (data: ChoreographyFormData) => {
      await createChoreography(data);
      await queryClient.invalidateQueries({ queryKey: choreographyKeys.all });
      const filters = new URLSearchParams({ filters: JSON.stringify({ search: data.name }) });
      await navigate(`/?${filters.toString()}`);
    },
    failureMessage: () => "Failed to create choreography",
  });
  const form = useChoreographyFormViewModel({
    onSubmit: saveFlow.actions.submit,
    initialData: initial?.initialData,
    initialCopperKnobDance: initial?.dance,
  });

  return {
    state: { ...saveFlow.state, form },
    actions: { ...saveFlow.actions, cancel: () => void navigate("/") },
  };
};
