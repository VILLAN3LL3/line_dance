import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";

import { useLevelsQuery } from "../../metadata";
import { fetchCopperKnobDance } from "../api";
import { createInitialFormData } from "../model/choreography-form";
import { applyCopperKnobDance } from "../model/copperknob";

export function useChoreographyCreatePrefill() {
  const [params] = useSearchParams();
  const ref = params.get("copperknobRef");
  const levels = useLevelsQuery();
  const prefill = useQuery({
    queryKey: ["copperknob", "dance", ref],
    queryFn: () => fetchCopperKnobDance(ref ?? ""),
    enabled: ref !== null,
    staleTime: 5 * 60_000,
  });
  const failed = ref !== null && (prefill.isError || levels.isError);
  const loading = ref !== null && !failed && (prefill.isPending || levels.isPending);
  const dance = failed ? undefined : prefill.data;
  return {
    state: {
      loading,
      error: failed
        ? "Could not load CopperKnob metadata. You can enter the dance manually."
        : null,
      dance,
      initialData:
        dance && levels.data
          ? applyCopperKnobDance(createInitialFormData(), dance, levels.data)
          : undefined,
    },
  };
}
