import { readApiKey, requestApi } from './gateway.ts';
import { reserveRequest } from './repository.ts';
import { danceResponseSchema, searchResponseSchema } from './operations.ts';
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

export async function search(input: SearchInput): Promise<Result<CopperKnobDance[]>> {
  const params = new URLSearchParams(input);
  const result = await request(`stepsheets/search?${params}`);
  if ('error' in result) return result;
  const parsed = searchResponseSchema.safeParse(result.value);
  return parsed.success ? { value: parsed.data.data } : { error: 'invalid_response' };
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
