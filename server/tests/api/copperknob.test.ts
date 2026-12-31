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
  await runQuery('DELETE FROM choreographies');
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
    expect(response.body).toEqual({ data: [dance], skipped: 0 });
    expect(requestApi).toHaveBeenCalledWith(
      'test-search-key',
      'stepsheets/search?q=Example&type=all',
    );
  });

  it('optionally adds all exact local reference matches without forwarding the option', async () => {
    vi.mocked(readApiKey).mockResolvedValue('test-search-matches-key');
    const level = '(SELECT id FROM levels WHERE name = ?)';
    const first = await runQuery(
      `INSERT INTO choreographies (name, level_id, copperknob_ref) VALUES (?, ${level}, ?)`,
      ['Existing one', 'BEGINNER', dance.ref],
    );
    const second = await runQuery(
      `INSERT INTO choreographies (name, level_id, copperknob_ref) VALUES (?, ${level}, ?)`,
      ['Existing two', 'BEGINNER', dance.ref],
    );
    const other = { ...dance, ref: 'OTHER', url: 'https://www.copperknob.co.uk/stepsheets/OTHER' };
    vi.mocked(requestApi).mockResolvedValue(new Response(JSON.stringify({ data: [dance, other] })));

    const response = await request(app)
      .get('/api/copperknob/search')
      .query({ q: 'Example', type: 'title', include_matches: 'true' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: [
        {
          ...dance,
          matches: [
            { id: first.id, name: 'Existing one' },
            { id: second.id, name: 'Existing two' },
          ],
        },
        { ...other, matches: [] },
      ],
      skipped: 0,
    });
    expect(requestApi).toHaveBeenCalledWith(
      'test-search-matches-key',
      'stepsheets/search?q=Example&type=title',
    );
    const invalid = await request(app)
      .get('/api/copperknob/search')
      .query({ q: 'Example', include_matches: 'invalid' });
    expect(invalid.status).toBe(400);
  });

  it('accepts numeric and string counts and walls in the same search response', async () => {
    vi.mocked(readApiKey).mockResolvedValue('test-numeric-key');
    const numericDance = {
      ref: '55N2KLW',
      title: 'Baluba Shake',
      choreographer: 'GraceQueen (KOR) - December 2026',
      count: 32,
      wall: 2,
      level: 'Beginner',
      music: 'Baluba Shake - Brunetta',
      url: 'https://www.copperknob.co.uk/stepsheets/55N2KLW/baluba-shake',
    };
    const frenchDance = {
      ref: 'HQ8ZCB4',
      title: 'Portland Cha Easy (fr)',
      choreographer: 'Cheryl Rogers (USA) - Juin 2022',
      count: 32,
      wall: 2,
      level: 'Débutant',
      music: 'Mercy - Valntn',
      url: 'https://www.copperknob.co.uk/stepsheets/HQ8ZCB4/portland-cha-easy-fr',
    };
    vi.mocked(requestApi).mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 200,
          message: null,
          query: 'dance',
          type: 'all',
          results: 3,
          data: [numericDance, dance, frenchDance],
        }),
      ),
    );

    const response = await request(app).get('/api/copperknob/search').query({ q: 'dance' });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([
      { ...numericDance, count: '32', wall: '2' },
      dance,
      { ...frenchDance, count: '32', wall: '2' },
    ]);
  });

  it('keeps other fields and results when individual metadata fields cannot be interpreted', async () => {
    vi.mocked(readApiKey).mockResolvedValue('test-invalid-count-key');
    vi.mocked(requestApi).mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [
            { ...dance, count: 32.5, wall: null, level: ['Beginner'], music: null },
            { ...dance, ref: 'OTHER', url: 'https://www.copperknob.co.uk/stepsheets/OTHER/test' },
            { ...dance, ref: 'INVALID', url: 'https://example.com/stepsheets/INVALID' },
            { ...dance, ref: 'BROKEN', url: 'not a URL' },
            { ...dance, ref: 'MISMATCH', url: dance.url },
            null,
          ],
        }),
      ),
    );

    const response = await request(app).get('/api/copperknob/search').query({ q: 'dance' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: [
        { ...dance, count: '32.5', wall: null, level: null, music: null },
        { ...dance, ref: 'OTHER', url: 'https://www.copperknob.co.uk/stepsheets/OTHER/test' },
      ],
      skipped: 4,
    });
  });

  it('still rejects a malformed response envelope', async () => {
    vi.mocked(readApiKey).mockResolvedValue('test-invalid-envelope-key');
    vi.mocked(requestApi).mockResolvedValue(new Response(JSON.stringify({ data: 'invalid' })));

    const response = await request(app).get('/api/copperknob/search').query({ q: 'dance' });

    expect(response.status).toBe(503);
    expect(response.body).toEqual({ error: 'invalid_response' });
  });

  it('keeps an identifiable result when optional metadata is missing', async () => {
    vi.mocked(readApiKey).mockResolvedValue('test-missing-fields-key');
    vi.mocked(requestApi).mockResolvedValue(
      new Response(JSON.stringify({ data: [{ ref: dance.ref, url: dance.url }] })),
    );

    const response = await request(app).get('/api/copperknob/search').query({ q: 'dance' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: [
        {
          ref: dance.ref,
          url: dance.url,
          title: null,
          choreographer: null,
          count: null,
          wall: null,
          level: null,
          music: null,
        },
      ],
      skipped: 0,
    });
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
    vi.mocked(requestApi).mockResolvedValue(
      new Response(JSON.stringify({ data: { ...dance, count: 32, wall: 4 } })),
    );
    const url = 'https://www.copperknob.co.uk/stepsheets/ABC123/example';
    const valid = await request(app).get('/api/url-check').query({ url });
    expect(valid.body).toEqual({ ok: true, status: 200 });
    expect(requestApi).toHaveBeenCalledWith('test-link-key', 'stepsheets/ABC123');

    vi.mocked(requestApi).mockResolvedValueOnce(
      new Response(JSON.stringify({ data: { ...dance, count: null, music: null } })),
    );
    const missingMetadata = await request(app).get('/api/url-check').query({ url });
    expect(missingMetadata.body).toEqual({ ok: true, status: 200 });

    vi.mocked(requestApi).mockResolvedValueOnce(
      new Response(JSON.stringify({ data: { ...dance, ref: 'OTHER' } })),
    );
    const invalid = await request(app).get('/api/url-check').query({ url });
    expect(invalid.body).toEqual({ ok: null, status: null, reason: 'invalid_response' });
  });

  it('returns popular dances with their original ranks and all exact reference matches', async () => {
    vi.mocked(readApiKey).mockResolvedValue('test-popular-key');
    const level = '(SELECT id FROM levels WHERE name = ?)';
    const first = await runQuery(
      `INSERT INTO choreographies (name, level_id, copperknob_ref) VALUES (?, ${level}, ?)`,
      ['Existing one', 'BEGINNER', dance.ref],
    );
    const second = await runQuery(
      `INSERT INTO choreographies (name, level_id, copperknob_ref) VALUES (?, ${level}, ?)`,
      ['Existing two', 'BEGINNER', dance.ref],
    );
    await runQuery(`INSERT INTO choreographies (name, level_id) VALUES (?, ${level})`, [
      dance.title,
      'BEGINNER',
    ]);
    const other = { ...dance, ref: 'OTHER', url: 'https://www.copperknob.co.uk/stepsheets/OTHER' };
    vi.mocked(requestApi).mockResolvedValue(
      new Response(JSON.stringify({ data: [dance, null, { ...other, wall: 2 }] })),
    );

    const response = await request(app).get('/api/copperknob/most-popular');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      data: [
        {
          ...dance,
          rank: 1,
          matches: [
            { id: first.id, name: 'Existing one' },
            { id: second.id, name: 'Existing two' },
          ],
        },
        { ...other, wall: '2', rank: 3, matches: [] },
      ],
      skipped: 1,
    });
    expect(requestApi).toHaveBeenCalledWith('test-popular-key', 'stepsheets/mostpopular');
  });

  it('accepts 99 popular results and reports unavailable API responses', async () => {
    vi.mocked(readApiKey).mockResolvedValue('test-popular-limit-key');
    vi.mocked(requestApi).mockResolvedValueOnce(
      new Response(JSON.stringify({ data: Array.from({ length: 99 }, () => dance) })),
    );
    const response = await request(app).get('/api/copperknob/most-popular');
    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(99);

    vi.mocked(requestApi).mockResolvedValueOnce(new Response(null, { status: 429 }));
    const limited = await request(app).get('/api/copperknob/most-popular');
    expect(limited.status).toBe(429);
    expect(limited.body).toEqual({ error: 'rate_limited' });
  });

  it('handles empty, invalid and disabled popular responses explicitly', async () => {
    vi.mocked(readApiKey).mockResolvedValue('test-popular-validation-key');
    vi.mocked(requestApi).mockResolvedValueOnce(new Response(JSON.stringify({ data: [] })));
    const empty = await request(app).get('/api/copperknob/most-popular');
    expect(empty.body).toEqual({ data: [], skipped: 0 });

    vi.mocked(requestApi).mockResolvedValueOnce(
      new Response(JSON.stringify({ data: Array.from({ length: 100 }, () => dance) })),
    );
    const invalid = await request(app).get('/api/copperknob/most-popular');
    expect(invalid.status).toBe(503);
    expect(invalid.body).toEqual({ error: 'invalid_response' });

    vi.mocked(readApiKey).mockResolvedValue(null);
    const disabled = await request(app).get('/api/copperknob/most-popular');
    expect(disabled.status).toBe(503);
    expect(disabled.body).toEqual({ error: 'disabled' });
  });

  it('looks up validated references for prefilling without accepting mismatched results', async () => {
    vi.mocked(readApiKey).mockResolvedValue('test-prefill-key');
    vi.mocked(requestApi).mockResolvedValueOnce(new Response(JSON.stringify({ data: dance })));
    const found = await request(app).get('/api/copperknob/stepsheets/ABC123');
    expect(found.status).toBe(200);
    expect(found.body).toEqual({ data: dance });

    const invalid = await request(app).get('/api/copperknob/stepsheets/not-valid');
    expect(invalid.status).toBe(400);

    vi.mocked(requestApi).mockResolvedValueOnce(new Response(null, { status: 404 }));
    const missing = await request(app).get('/api/copperknob/stepsheets/ABC123');
    expect(missing.status).toBe(404);

    const other = { ...dance, ref: 'OTHER', url: 'https://www.copperknob.co.uk/stepsheets/OTHER' };
    vi.mocked(requestApi).mockResolvedValueOnce(new Response(JSON.stringify({ data: other })));
    const mismatch = await request(app).get('/api/copperknob/stepsheets/ABC123');
    expect(mismatch.status).toBe(503);
    expect(mismatch.body).toEqual({ error: 'invalid_response' });
  });

  it('enforces a shared rolling limit of 60 requests', async () => {
    const results = await Promise.all(
      Array.from({ length: 61 }, () => reserveRequest(() => 100_000)),
    );
    expect(results.filter(Boolean)).toHaveLength(60);
    expect(await reserveRequest(() => 160_000)).toBe(true);
  });
});
