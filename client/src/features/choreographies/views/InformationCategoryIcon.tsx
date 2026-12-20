import { AppIcon } from "../../../shared/ui";
import type { AppIconName } from "../../../shared/ui/AppIcon";

const icons: Record<string, AppIconName> = {
  restart: "restart",
  tag: "tag",
  ending: "ending",
  intro: "intro",
  sequence: "sequence",
  styling: "styling",
};

export function InformationCategoryIcon({ category }: { readonly category: string }) {
  return <AppIcon name={icons[category.toLowerCase()] ?? "info"} />;
}
