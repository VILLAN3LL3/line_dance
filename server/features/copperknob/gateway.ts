import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { serverRoot } from '../../utils/server-paths.ts';

export async function readApiKey(): Promise<string | null> {
  const configuredPath = process.env.COPPERKNOB_API_KEY_FILE;
  const file = configuredPath
    ? path.resolve(serverRoot, configuredPath)
    : path.join(serverRoot, 'data', 'copperknob-api-key');
  try {
    const key = (await readFile(file, 'utf8')).trim();
    return key || null;
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return null;
    throw error;
  }
}

export async function requestApi(key: string, endpoint: string): Promise<Response> {
  const url = new URL(endpoint, 'https://api.copperknob.co.uk/v1/');
  if (url.origin !== 'https://api.copperknob.co.uk') throw new Error('Invalid API endpoint');
  return fetch(url, {
    headers: { Authorization: `Bearer ${key}` },
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  });
}
