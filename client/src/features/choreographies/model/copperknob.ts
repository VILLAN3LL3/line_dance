import type { ChoreographyFormData, CopperKnobDance } from "../../../types";
import { ensureEmptySongRow, songHasContent } from "./choreography-songs";

const authorDateSuffix =
  /\s*[-–]\s+(?:January|February|March|April|May|June|July|August|September|October|November|December|janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\s+(\d{4})$/i;
const ambiguousAuthor = /[,;&]|\s+and\s+|\s+[-–]\s+/i;

function positiveInteger(value: string | null): number | undefined {
  if (!value || !/^[1-9]\d*$/.test(value.trim())) return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

function choreographers(value: string): string[] {
  const names = value.split(/,\s*|\s+&\s+|\s+and\s+/i).map((name) => name.trim());
  if (names.some((name) => !name || ambiguousAuthor.test(name))) return [];
  if (names.length > 1 && names.some((name) => !/\s+\([A-Z]{2,3}\)$/i.test(name))) return [];
  return names;
}

function musicFields(value: string | null): { title: string; artist: string } | null {
  if (!value) return null;
  const separator = value.indexOf(" - ");
  if (separator < 0) return null;
  const title = value.slice(0, separator).trim();
  const artist = value
    .slice(separator + 3)
    .split(":", 1)[0]
    .trim();
  if (!title || !artist || artist.includes(" - ")) return null;
  return { title, artist };
}

function matchingLevel(value: string | null, levels: { name: string }[]): string | undefined {
  const words = value?.trim().split(/\s+/).filter(Boolean).slice(0, 2) ?? [];
  if (!words.length) return undefined;
  for (const candidate of [words.join(" "), words[0]]) {
    const level = levels.find(
      (item) => item.name.trim().replace(/\s+/g, " ").toLowerCase() === candidate.toLowerCase(),
    );
    if (level) return level.name;
  }
  return undefined;
}

export function applyCopperKnobDance(
  form: ChoreographyFormData,
  dance: CopperKnobDance,
  levels: { name: string }[],
): ChoreographyFormData {
  if (form.copperknob_source_url && form.copperknob_source_url !== dance.url) return form;
  const level = matchingLevel(dance.level, levels);
  const songs = form.choreography_songs ?? [];
  const music = musicFields(dance.music);
  const canAddSong = !songs.some(songHasContent) && music;
  const choreographer = dance.choreographer?.trim() ?? "";
  const date = authorDateSuffix.exec(choreographer);
  const authorText = date ? choreographer.slice(0, date.index).trim() : choreographer;
  const authors = choreographers(authorText);
  return {
    ...form,
    name: form.name.trim() ? form.name : dance.title?.trim() || form.name,
    level: form.level || level || "",
    count: form.count ?? positiveInteger(dance.count),
    wall_count: form.wall_count ?? positiveInteger(dance.wall),
    creation_year: form.creation_year ?? (date ? Number(date[1]) : undefined),
    step_sheet_link: form.step_sheet_link || dance.url,
    copperknob_source_url: dance.url,
    authors: form.authors.length === 0 && authors.length ? authors : form.authors,
    choreography_songs: canAddSong ? ensureEmptySongRow([{ ...songs[0], ...music }]) : songs,
  };
}
