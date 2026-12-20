import { AppIcon } from "../../../shared/ui";
import type { PracticeLogEntry } from "../../../types";

export function PracticeEntryIcon({ entry }: { readonly entry: PracticeLogEntry }) {
  return <AppIcon name={entry.step !== null ? "timer" : entry.confidence} />;
}
