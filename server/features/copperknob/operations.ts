import { z } from 'zod';

const textField = z
  .unknown()
  .optional()
  .transform((value) => (typeof value === 'string' ? value : null));
const countOrWall = z
  .unknown()
  .optional()
  .transform((value) => {
    if (typeof value === 'string') return value;
    return typeof value === 'number' && Number.isFinite(value) ? String(value) : null;
  });

export const danceSchema = z
  .object({
    ref: z.string().regex(/^[A-Z0-9]+$/),
    title: textField,
    choreographer: textField,
    count: countOrWall,
    wall: countOrWall,
    level: textField,
    music: textField,
    url: z.url().refine((value) => {
      if (!URL.canParse(value)) return false;
      const url = new URL(value);
      return url.protocol === 'https:' && url.hostname === 'www.copperknob.co.uk';
    }),
  })
  .refine((dance) => stepSheetRefFromText(dance.url) === dance.ref);

export const searchResponseSchema = z.object({ data: z.array(z.unknown()).max(50) });
export const popularResponseSchema = z.object({ data: z.array(z.unknown()).max(99) });
export const danceResponseSchema = z.object({ data: danceSchema });
export const refSchema = z
  .string()
  .regex(/^[A-Z0-9]+$/)
  .max(200);
export const searchInputSchema = z.object({
  q: z.string().trim().min(1).max(200),
  type: z.enum(['all', 'title', 'music', 'choreographer']).default('all'),
  include_matches: z.enum(['true', 'false']).optional(),
});

export type CopperKnobDance = z.output<typeof danceSchema>;
export type SearchInput = z.output<typeof searchInputSchema>;

export function parseDanceItems(items: unknown[]): {
  data: { dance: CopperKnobDance; rank: number }[];
  skipped: number;
} {
  const data: { dance: CopperKnobDance; rank: number }[] = [];
  items.forEach((item, index) => {
    const parsed = danceSchema.safeParse(item);
    if (parsed.success) data.push({ dance: parsed.data, rank: index + 1 });
  });
  return { data, skipped: items.length - data.length };
}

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
