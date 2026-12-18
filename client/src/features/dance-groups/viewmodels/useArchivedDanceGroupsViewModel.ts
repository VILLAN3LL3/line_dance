import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

import { getApiErrorMessage } from "../../../shared/http/apiErrors";
import { danceGroupPath } from "../model/paths";
import { useDanceGroupArchiveMutations } from "./useDanceGroupArchiveMutations";
import { useArchivedDanceGroupsQuery } from "./useDanceGroupQueries";

/** ViewModel for the page listing archived dance groups, where they can be reactivated. */
export const useArchivedDanceGroupsViewModel = () => {
  const navigate = useNavigate();
  const groupsQuery = useArchivedDanceGroupsQuery();
  const { reactivate } = useDanceGroupArchiveMutations();
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (groupsQuery.error) console.error(groupsQuery.error);
  }, [groupsQuery.error]);

  const reactivateGroup = async (id: number) => {
    setActionError(null);
    try {
      await reactivate.mutateAsync(id);
    } catch (err) {
      setActionError(getApiErrorMessage(err) ?? "Failed to reactivate dance group");
      console.error(err);
    }
  };

  return {
    state: {
      groups: groupsQuery.data ?? [],
      isLoading: groupsQuery.isFetching || reactivate.isPending,
      error: actionError ?? (groupsQuery.isError ? "Failed to load archived dance groups" : null),
    },
    actions: {
      reactivate: reactivateGroup,
      openGroup: (id: number) => void navigate(danceGroupPath(id)),
    },
  };
};
