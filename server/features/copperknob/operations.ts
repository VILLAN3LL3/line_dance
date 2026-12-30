import { z } from 'zod';

export const danceSchema = z
  .object({
    ref: z.string().regex(/^[A-Z0-9]+$/),
    title: z.string(),
    choreographer: z.string(),
    count: z.string(),
    wall: z.string(),
    level: z.string(),
    music: z.string(),
    url: z.url().refine((value) => {
      const url = new URL(value);
      return url.protocol === 'https:' && url.hostname === 'www.copperknob.co.uk';
    }),
  })
  .refine((dance) => stepSheetRefFromText(dance.url) === dance.ref);

export const searchResponseSchema = z.object({ data: z.array(danceSchema).max(50) });
export const danceResponseSchema = z.object({ data: danceSchema });
export const searchInputSchema = z.object({
  q: z.string().trim().min(1).max(200),
  type: z.enum(['all', 'title', 'music', 'choreographer']).default('all'),
});

export type CopperKnobDance = z.output<typeof danceSchema>;
export type SearchInput = z.output<typeof searchInputSchema>;

export function stepSheetRef(url: URL): string | null {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (!['copperknob.co.uk', 'www.copperknob.co.uk'].includes(url.hostname.toLowerCase())) {
    return null;
  }
  const match = /^\/stepsheets\/([a-z0-9]+)(?:\/|$)/i.exec(url.pathname);
  return match ? match[1].toUpperCase() : null;
}

export function stepSheetRefFromText(value: unknown): string | null {
  if (typeof value !== 'string' || !URL.canParse(value.trim())) return null;
  return stepSheetRef(new URL(value.trim()));
}
