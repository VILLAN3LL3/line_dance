import { useMutation, useQueryClient } from "@tanstack/react-query";

import { archiveDanceGroup, reactivateDanceGroup } from "../api";
import { danceGroupKeys } from "../queryKeys";

/** Archive and reactivate commands; both refresh every dance group query. */
export function useDanceGroupArchiveMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: danceGroupKeys.all });
  const archive = useMutation({
    mutationFn: (id: number) => archiveDanceGroup(id),
    onSuccess: refresh,
  });
  const reactivate = useMutation({
    mutationFn: (id: number) => reactivateDanceGroup(id),
    onSuccess: refresh,
  });
  return { archive, reactivate };
}
