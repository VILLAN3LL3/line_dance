import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import app from '../setup/testApp.ts';
import { setupChoreographyTestDb } from '../setup/testChoreographyDb.ts';
import { runQuery } from '../../scripts/db.ts';
import { readApiKey, requestApi } from '../../features/copperknob/gateway.ts';
import { reserveRequest } from '../../features/copperknob/repository.ts';

vi.mock('../../features/copperknob/gateway.ts', () => ({
  readApiKey: vi.fn(),
  requestApi: vi.fn(),
}));

const dance = {
  ref: 'ABC123',
  title: 'Example',
  choreographer: 'Jane',
  count: '32',
  wall: '4',
  level: 'Beginner',
  music: 'Song - Artist',
  url: 'https://www.copperknob.co.uk/stepsheets/ABC123/example',
};

beforeAll(async () => {
  await setupChoreographyTestDb();
});

beforeEach(async () => {
  vi.resetAllMocks();
  vi.mocked(readApiKey).mockResolvedValue(null);
  await runQuery('DELETE FROM copperknob_requests');
});

describe('CopperKnob API', () => {
  it('disables the optional feature without a key', async () => {
    expect((await request(app).get('/api/copperknob/status')).body).toEqual({ enabled: false });
    const response = await request(app).get('/api/copperknob/search').query({ q: 'dance' });
    expect(response.status).toBe(503);
    expect(response.body).toEqual({ error: 'disabled' });
    expect(requestApi).not.toHaveBeenCalled();
  });

  it('validates searches and returns metadata from the API', async () => {
    vi.mocked(readApiKey).mockResolvedValue('test-search-key');
    vi.mocked(requestApi).mockResolvedValue(new Response(JSON.stringify({ data: [dance] })));
    const invalid = await request(app).get('/api/copperknob/search').query({ q: '' });
    expect(invalid.status).toBe(400);
    const response = await request(app).get('/api/copperknob/search').query({ q: 'Example' });
    expect(response.body).toEqual({ data: [dance] });
    expect(requestApi).toHaveBeenCalledWith(
      'test-search-key',
      'stepsheets/search?q=Example&type=all',
    );
  });

  it('disables a rejected key and does not retry it', async () => {
    vi.mocked(readApiKey).mockResolvedValue('test-rejected-key');
    vi.mocked(requestApi).mockResolvedValue(new Response(null, { status: 401 }));
    expect((await request(app).get('/api/copperknob/status')).body).toEqual({ enabled: false });
    expect((await request(app).get('/api/copperknob/search').query({ q: 'dance' })).status).toBe(
      503,
    );
    await request(app).get('/api/copperknob/search').query({ q: 'dance' });
    expect(requestApi).toHaveBeenCalledOnce();
  });

  it('distinguishes a valid key from a temporary API failure', async () => {
    vi.mocked(readApiKey).mockResolvedValue('test-valid-key');
    vi.mocked(requestApi).mockResolvedValueOnce(new Response(null, { status: 429 }));
    expect((await request(app).get('/api/copperknob/status')).status).toBe(429);
    vi.mocked(requestApi).mockResolvedValueOnce(new Response('{}'));
    expect((await request(app).get('/api/copperknob/status')).body).toEqual({ enabled: true });
    await request(app).get('/api/copperknob/status');
    expect(requestApi).toHaveBeenCalledTimes(2);
  });

  it('validates a stepsheet by reference and rejects mismatched API data', async () => {
    vi.mocked(readApiKey).mockResolvedValue('test-link-key');
    vi.mocked(requestApi).mockResolvedValue(new Response(JSON.stringify({ data: dance })));
    const url = 'https://www.copperknob.co.uk/stepsheets/ABC123/example';
    const valid = await request(app).get('/api/url-check').query({ url });
    expect(valid.body).toEqual({ ok: true, status: 200 });
    expect(requestApi).toHaveBeenCalledWith('test-link-key', 'stepsheets/ABC123');

    vi.mocked(requestApi).mockResolvedValueOnce(
      new Response(JSON.stringify({ data: { ...dance, ref: 'OTHER' } })),
    );
    const invalid = await request(app).get('/api/url-check').query({ url });
    expect(invalid.body).toEqual({ ok: null, status: null, reason: 'invalid_response' });
  });

  it('enforces a shared rolling limit of 60 requests', async () => {
    const results = await Promise.all(
      Array.from({ length: 61 }, () => reserveRequest(() => 100_000)),
    );
    expect(results.filter(Boolean)).toHaveLength(60);
    expect(await reserveRequest(() => 160_000)).toBe(true);
  });
});
