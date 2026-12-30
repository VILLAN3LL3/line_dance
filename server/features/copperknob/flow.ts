import { readApiKey, requestApi } from './gateway.ts';
import { findChoreographiesByRefs, reserveRequest } from './repository.ts';
import {
  danceResponseSchema,
  parseDanceItems,
  popularResponseSchema,
  searchResponseSchema,
} from './operations.ts';
import type { CopperKnobPopularResult } from '../../contracts/api.ts';
import type { CopperKnobDance, SearchInput } from './operations.ts';

type Failure = 'disabled' | 'rate_limited' | 'unavailable' | 'invalid_response' | 'not_found';
type Result<T> = { value: T } | { error: Failure };

let rejectedKey: string | null = null;
let acceptedKey: string | null = null;

export async function isEnabled(): Promise<Result<boolean>> {
  const key = await readApiKey();
  if (!key || key === rejectedKey) return { value: false };
  if (key === acceptedKey) return { value: true };
  const result = await request('stepsheets/XCZW7BV');
  if ('value' in result || result.error === 'not_found') return { value: true };
  if (result.error === 'disabled') return { value: false };
  return result;
}

async function request(endpoint: string): Promise<Result<unknown>> {
  const key = await readApiKey();
  if (!key || key === rejectedKey) return { error: 'disabled' };
  if (!(await reserveRequest())) return { error: 'rate_limited' };

  let response: Response;
  try {
    response = await requestApi(key, endpoint);
  } catch {
    process.stderr.write('[copperknob] API request failed\n');
    return { error: 'unavailable' };
  }
  if (response.status === 401) {
    rejectedKey = key;
    acceptedKey = null;
    process.stderr.write('[copperknob] API key rejected; integration disabled\n');
    return { error: 'disabled' };
  }
  if (response.status === 429) return { error: 'rate_limited' };
  if (response.status === 404) {
    acceptedKey = key;
    return { error: 'not_found' };
  }
  if (!response.ok) return { error: 'unavailable' };
  acceptedKey = key;
  try {
    return { value: await response.json() };
  } catch {
    return { error: 'invalid_response' };
  }
}

export async function search(
  input: SearchInput,
): Promise<Result<{ data: CopperKnobDance[]; skipped: number }>> {
  const params = new URLSearchParams(input);
  const result = await request(`stepsheets/search?${params}`);
  if ('error' in result) return result;
  const parsed = searchResponseSchema.safeParse(result.value);
  if (!parsed.success) return { error: 'invalid_response' };
  const { data, skipped } = parseDanceItems(parsed.data.data);
  if (skipped) process.stderr.write(`[copperknob] Skipped ${skipped} unidentifiable result(s)\n`);
  return { value: { data: data.map(({ dance }) => dance), skipped } };
}

export async function mostPopular(): Promise<Result<CopperKnobPopularResult>> {
  const result = await request('stepsheets/mostpopular');
  if ('error' in result) return result;
  const parsed = popularResponseSchema.safeParse(result.value);
  if (!parsed.success) return { error: 'invalid_response' };
  const { data, skipped } = parseDanceItems(parsed.data.data);
  if (skipped) process.stderr.write(`[copperknob] Skipped ${skipped} unidentifiable result(s)\n`);
  const refs = [...new Set(data.map(({ dance }) => dance.ref))];
  const matches = await findChoreographiesByRefs(refs);
  const byRef = new Map<string, { id: number; name: string }[]>();
  for (const match of matches) {
    const entries = byRef.get(match.copperknob_ref) ?? [];
    entries.push({ id: match.id, name: match.name });
    byRef.set(match.copperknob_ref, entries);
  }
  return {
    value: {
      data: data.map(({ dance, rank }) => ({
        ...dance,
        rank,
        matches: byRef.get(dance.ref) ?? [],
      })),
      skipped,
    },
  };
}

export async function findByRef(ref: string): Promise<Result<CopperKnobDance>> {
  if (!/^[A-Z0-9]+$/.test(ref)) throw new Error('Invalid CopperKnob reference');
  const result = await request(`stepsheets/${ref}`);
  if ('error' in result) return result;
  const parsed = danceResponseSchema.safeParse(result.value);
  return parsed.success && parsed.data.data.ref === ref
    ? { value: parsed.data.data }
    : { error: 'invalid_response' };
}
