import type { ChoreographyFormData, CopperKnobDance } from "../../../types";
import { ensureEmptySongRow, songHasContent } from "./choreography-songs";

function positiveInteger(value: string): number | undefined {
  if (!/^[1-9]\d*$/.test(value.trim())) return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

export function applyCopperKnobDance(
  form: ChoreographyFormData,
  dance: CopperKnobDance,
  levels: { name: string }[],
): ChoreographyFormData {
  if (form.copperknob_source_url && form.copperknob_source_url !== dance.url) return form;
  const level = levels.find((item) => item.name.toLowerCase() === dance.level.trim().toLowerCase());
  const songs = form.choreography_songs ?? [];
  const canAddSong = !songs.some(songHasContent) && Boolean(dance.music.trim());
  const singleAuthor = dance.choreographer.trim();
  return {
    ...form,
    name: form.name.trim() ? form.name : dance.title,
    level: form.level || level?.name || "",
    count: form.count ?? positiveInteger(dance.count),
    wall_count: form.wall_count ?? positiveInteger(dance.wall),
    step_sheet_link: form.step_sheet_link || dance.url,
    copperknob_source_url: dance.url,
    authors:
      form.authors.length === 0 && singleAuthor && !/[,;&]|\s+and\s+/i.test(singleAuthor)
        ? [singleAuthor]
        : form.authors,
    choreography_songs: canAddSong
      ? ensureEmptySongRow([{ ...songs[0], title: dance.music.trim() }])
      : songs,
  };
}
