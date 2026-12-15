import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { useLocation, useMatch, useNavigate, useParams } from "react-router-dom";

import { browserHistory } from "../../../shared/browser/history";
import { getChoreographyUpdateErrorMessage } from "../../../shared/http/apiErrors";
import type { ChoreographyFormData } from "../../../types";
import { fetchChoreography, updateChoreography } from "../api";
import { choreographyToFormData } from "../model/choreography-level";
import { buildChoreographyEditPath, buildChoreographyViewPath } from "../model/choreography-paths";
import { choreographyKeys } from "../queryKeys";
import { useChoreographyCardViewModel } from "./useChoreographyCardViewModel";
import { useChoreographyFormViewModel } from "./useChoreographyFormViewModel";
import { useDeleteChoreographyMutation } from "./useChoreographyQueries";
import { useSaveWithDuplicateCheck } from "./useSaveWithDuplicateCheck";

/** ViewModel for a single choreography: read-only card, edit form and deletion. */
export const useChoreographyDetailViewModel = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { id } = useParams<{ id: string }>();
  const choreographyId = Number(id);
  const hasValidId = Number.isFinite(choreographyId);
  const isEditRoute = useMatch("/choreographies/:id/edit") !== null;
  const isEditQueryMode = new URLSearchParams(location.search).get("edit") === "1";
  const editModeFromNavigation = Boolean(
    (location.state as { editMode?: boolean } | null)?.editMode,
  );

  const mode = isEditRoute || editModeFromNavigation || isEditQueryMode ? "edit" : "view";
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const choreographyQuery = useQuery({
    queryKey: choreographyKeys.detail(choreographyId),
    queryFn: () => fetchChoreography(choreographyId),
    enabled: hasValidId,
  });
  const deleteMutation = useDeleteChoreographyMutation();
  const cardViewModel = useChoreographyCardViewModel();

  const saveFlow = useSaveWithDuplicateCheck({
    save: async (data: ChoreographyFormData) => {
      await updateChoreography(choreographyId, data);
      await queryClient.invalidateQueries({ queryKey: choreographyKeys.all });
      await navigate(buildChoreographyViewPath(choreographyId), { replace: true });
    },
    failureMessage: getChoreographyUpdateErrorMessage,
    excludeId: choreographyId,
  });
  const formInitialData = useMemo(
    () => (choreographyQuery.data ? choreographyToFormData(choreographyQuery.data) : undefined),
    [choreographyQuery.data],
  );
  const form = useChoreographyFormViewModel({
    initialData: formInitialData,
    initialDataKey: hasValidId ? choreographyId : undefined,
    onSubmit: saveFlow.actions.submit,
  });

  useEffect(() => {
    if (!isEditRoute && hasValidId && (isEditQueryMode || editModeFromNavigation)) {
      void navigate(buildChoreographyEditPath(choreographyId), { replace: true, state: null });
    }
  }, [choreographyId, editModeFromNavigation, hasValidId, isEditQueryMode, isEditRoute, navigate]);

  useEffect(() => {
    if (choreographyQuery.error) console.error(choreographyQuery.error);
  }, [choreographyQuery.error]);

  const removeChoreography = async () => {
    setDeleteError(null);
    try {
      await deleteMutation.mutateAsync(choreographyId);
      await navigate("/");
    } catch (err) {
      setDeleteError("Failed to delete choreography");
      console.error(err);
    }
  };

  const cancelEdit = () => {
    form.actions.reset(formInitialData);
    saveFlow.actions.cancelDuplicate();
    void navigate(buildChoreographyViewPath(choreographyId), { replace: true });
  };

  const loadError = choreographyQuery.isError ? "Failed to load choreography" : null;

  return {
    state: {
      choreography: choreographyQuery.data ?? null,
      mode,
      hasValidId,
      isInitialLoading: choreographyQuery.isPending && hasValidId,
      isBusy: saveFlow.state.isSaving || deleteMutation.isPending,
      error: saveFlow.state.error ?? deleteError ?? loadError,
      duplicates: saveFlow.state.duplicates,
      showBackButton: mode === "view" && browserHistory.canGoBack(),
      cardViewModel,
      form,
    },
    actions: {
      startEdit: () => void navigate(buildChoreographyEditPath(choreographyId)),
      cancelEdit,
      back: () => void navigate(-1),
      removeChoreography,
      submit: saveFlow.actions.submit,
      confirmDuplicate: saveFlow.actions.confirmDuplicate,
      cancelDuplicate: saveFlow.actions.cancelDuplicate,
    },
  };
};
