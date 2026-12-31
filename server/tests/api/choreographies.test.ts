import { describe, it, expect, beforeAll, beforeEach, vi } from 'vitest';
import request from 'supertest';
import { setupChoreographyTestDb, clearChoreographyTables } from '../setup/testChoreographyDb.ts';
import app from '../setup/testChoreographyApp.ts';
import {
  allQuery,
  getDatabase,
  runQuery,
  DATABASE_RESTARTING_ERROR_CODE,
} from '../../scripts/db.ts';
import * as databaseModule from '../../scripts/db.ts';

beforeAll(async () => {
  await setupChoreographyTestDb();
});

beforeEach(async () => {
  await clearChoreographyTables();
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function createChoreo(overrides: object = {}): Promise<{ id: number }> {
  const res = await request(app)
    .post('/api/choreographies')
    .send({
      name: 'Test Dance',
      level: 'Beginner',
      count: 32,
      wall_count: 4,
      ...overrides,
    });
  return res.body;
}

// ---------------------------------------------------------------------------
// GET /api/choreographies
// ---------------------------------------------------------------------------

describe('GET /api/choreographies', () => {
  it('retains the CopperKnob source when a choreography is edited', async () => {
    const source = 'https://www.copperknob.co.uk/stepsheets/ABC123/example';
    const { id } = await createChoreo({ copperknob_source_url: source });
    const edit = await request(app)
      .put(`/api/choreographies/${id}`)
      .send({ name: 'Updated', level: 'Beginner' });
    expect(edit.status).toBe(200);
    const result = await request(app).get(`/api/choreographies/${id}`);
    expect(result.body.copperknob_source_url).toBe(source);
    expect(result.body.copperknob_ref).toBe('ABC123');
  });

  it('updates the stored reference when a manually entered step sheet changes', async () => {
    const { id } = await createChoreo({
      step_sheet_link: 'https://www.copperknob.co.uk/stepsheets/abc123/example',
    });
    expect((await request(app).get(`/api/choreographies/${id}`)).body.copperknob_ref).toBe(
      'ABC123',
    );
    await request(app)
      .put(`/api/choreographies/${id}`)
      .send({ name: 'Updated', level: 'Beginner', step_sheet_link: 'https://example.com/sheet' });
    expect(
      (await request(app).get(`/api/choreographies/${id}`)).body.copperknob_ref,
    ).toBeUndefined();
  });

  it('updates an imported dance reference from its step sheet while preserving the original source', async () => {
    const source = 'https://www.copperknob.co.uk/stepsheets/ABC123/original';
    const replacement = 'https://www.copperknob.co.uk/stepsheets/xyz987/replacement';
    const { id } = await createChoreo({ copperknob_source_url: source, step_sheet_link: source });

    const edit = await request(app).put(`/api/choreographies/${id}`).send({
      name: 'Updated',
      level: 'Beginner',
      step_sheet_link: replacement,
      copperknob_source_url: source,
    });
    expect(edit.status).toBe(200);
    let result = await request(app).get(`/api/choreographies/${id}`);
    expect(result.body).toMatchObject({
      step_sheet_link: replacement,
      copperknob_source_url: source,
      copperknob_ref: 'XYZ987',
    });

    const remove = await request(app)
      .put(`/api/choreographies/${id}`)
      .send({ name: 'Updated', level: 'Beginner', step_sheet_link: 'https://example.com/sheet' });
    expect(remove.status).toBe(200);
    result = await request(app).get(`/api/choreographies/${id}`);
    expect(result.body).toMatchObject({ copperknob_source_url: source, copperknob_ref: 'ABC123' });
  });

  it('derives the reference from the retained source when the step sheet is removed', async () => {
    const source = 'https://www.copperknob.co.uk/stepsheets/ABC123/original';
    const otherSource = 'https://www.copperknob.co.uk/stepsheets/OTHER/different';
    const { id } = await createChoreo({ copperknob_source_url: source, step_sheet_link: source });
    const edit = await request(app).put(`/api/choreographies/${id}`).send({
      name: 'Updated',
      level: 'Beginner',
      step_sheet_link: '',
      copperknob_source_url: otherSource,
    });
    expect(edit.status).toBe(200);
    const result = await request(app).get(`/api/choreographies/${id}`);
    expect(result.body).toMatchObject({ copperknob_source_url: source, copperknob_ref: 'ABC123' });
  });

  it('rejects a CopperKnob source pointing at a different site', async () => {
    const result = await request(app)
      .post('/api/choreographies')
      .send({ name: 'Dance', level: 'Beginner', copperknob_source_url: 'https://example.com/' });
    expect(result.status).toBe(400);
    expect(result.body.issues).toContainEqual({
      field: 'copperknob_source_url',
      key: 'invalid_url',
    });
  });

  it('returns empty data array when no choreographies exist', async () => {
    const res = await request(app).get('/api/choreographies');
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
    expect(res.body.pagination.total).toBe(0);
  });

  it('returns created choreographies with enriched fields', async () => {
    await createChoreo({
      name: 'My Dance',
      authors: ['Jane'],
      tags: ['fun'],
      step_figures: ['Mambo'],
    });

    const res = await request(app).get('/api/choreographies');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(1);
    const c = res.body.data[0];
    expect(c.name).toBe('My Dance');
    expect(c.authors).toEqual(['Jane']);
    expect(c.tags).toEqual(['fun']);
    expect(c.step_figures).toEqual(['Mambo']);
  });

  it('paginates results with page and limit params', async () => {
    for (let i = 1; i <= 5; i++) {
      await createChoreo({ name: `Dance ${i}` });
    }

    const res = await request(app).get('/api/choreographies?page=1&limit=2');
    expect(res.body.data).toHaveLength(2);
    expect(res.body.pagination.total).toBe(5);
    expect(res.body.pagination.totalPages).toBe(3);
  });

  it('preserves numeric-prefix and repeated-query pagination', async () => {
    await createChoreo({ name: 'Dance A' });
    await createChoreo({ name: 'Dance B' });
    const res = await request(app).get('/api/choreographies?page=2suffix&page=3&limit=1suffix');
    expect(res.status).toBe(200);
    expect(res.body.pagination).toEqual({ page: 2, limit: 1, total: 2, totalPages: 2 });
    expect(res.body.data.map((item: { name: string }) => item.name)).toEqual(['Dance B']);
  });
});

// ---------------------------------------------------------------------------
// POST /api/choreographies
// ---------------------------------------------------------------------------

describe('POST /api/choreographies', () => {
  it('rolls back the choreography and related records if a tag assignment fails', async () => {
    await runQuery(
      "CREATE TEMP TRIGGER reject_choreography_tag BEFORE INSERT ON personal_data.choreography_tags BEGIN SELECT RAISE(ABORT, 'Forced tag failure'); END",
    );
    try {
      const response = await request(app)
        .post('/api/choreographies')
        .send({
          name: 'Failed Dance',
          level: 'Beginner',
          authors: ['New Author'],
          tags: ['New Tag'],
        });
      expect(response.status).toBe(500);
      expect((await request(app).get('/api/choreographies')).body.data).toEqual([]);
      expect(await allQuery("SELECT name FROM authors WHERE name = 'New Author'")).toEqual([]);
      expect(await allQuery("SELECT name FROM personal_data.tags WHERE name = 'New Tag'")).toEqual(
        [],
      );
    } finally {
      await runQuery('DROP TRIGGER reject_choreography_tag');
    }
  });

  it('creates a choreography with required fields only and returns 201', async () => {
    const res = await request(app)
      .post('/api/choreographies')
      .send({ name: 'Simple Dance', level: 'Intermediate' });

    expect(res.status).toBe(201);
    expect(res.body.id).toBeDefined();
    expect(res.body.message).toMatch(/created/i);
  });

  describe('choreography field validation', () => {
    it('rejects non-integer values for numeric fields on validation, creation and partial update', async () => {
      const body = { count: 1.5, wall_count: 'many', creation_year: 2020.5 };
      const issues = [
        { field: 'count', key: 'invalid_integer' },
        { field: 'wall_count', key: 'invalid_integer' },
        { field: 'creation_year', key: 'invalid_integer' },
      ];
      const full = { name: 'Dance', level: 'Beginner', ...body };
      const created = await createChoreo();
      for (const response of [
        await request(app).post('/api/choreographies/validate').send(full),
        await request(app).post('/api/choreographies').send(full),
        await request(app).put(`/api/choreographies/${created.id}`).send(body),
      ]) {
        expect(response.status).toBe(400);
        expect(response.body.issues).toEqual(issues);
      }
      const saved = await request(app).get(`/api/choreographies/${created.id}`);
      expect(saved.body.count).toBe(32);
    });

    it('accepts zero and clears optional numeric values', async () => {
      const response = await request(app).post('/api/choreographies').send({
        name: 'Zero',
        level: 'Beginner',
        count: 0,
        wall_count: null,
        creation_year: '',
      });
      expect(response.status).toBe(201);
      const saved = await request(app).get(`/api/choreographies/${response.body.id}`);
      expect(saved.body.count).toBe(0);
      expect(saved.body).not.toHaveProperty('wall_count');
      expect(saved.body).not.toHaveProperty('creation_year');
    });

    it('returns all field issues without creating a choreography', async () => {
      const body = {
        name: '  ',
        level: '',
        demo_video_url: 'invalid',
        choreography_information: [
          { category: 'Restart', description: '' },
          { category: '', description: 'Details' },
          { category: '', description: '' },
        ],
      };
      const response = await request(app).post('/api/choreographies/validate').send(body);
      expect(response.status).toBe(400);
      expect(response.body.issues).toEqual(
        expect.arrayContaining([
          { field: 'name', key: 'required' },
          { field: 'level', key: 'required' },
          { field: 'demo_video_url', key: 'invalid_url' },
          { field: 'choreography_information.0.description', key: 'required' },
          { field: 'choreography_information.1.category', key: 'required' },
        ]),
      );
      expect(response.body.issues).toHaveLength(5);
      const create = await request(app).post('/api/choreographies').send(body);
      expect(create.status).toBe(400);
      expect(create.body.issues).toEqual(response.body.issues);
      expect((await request(app).get('/api/choreographies')).body.data).toHaveLength(0);
    });

    it('validates existing levels and rejects invalid updates without changing the saved entry', async () => {
      const created = await createChoreo({ name: 'Original', level: 'Beginner' });
      const body = { name: 'Updated', level: 'Not a real level', step_sheet_link: 'not a URL' };
      const validation = await request(app).post('/api/choreographies/validate').send(body);
      expect(validation.body.issues).toEqual(
        expect.arrayContaining([
          { field: 'level', key: 'invalid_level' },
          { field: 'step_sheet_link', key: 'invalid_url' },
        ]),
      );
      const update = await request(app).put(`/api/choreographies/${created.id}`).send(body);
      expect(update.status).toBe(400);
      expect(update.body.issues).toEqual(validation.body.issues);
      expect((await request(app).get(`/api/choreographies/${created.id}`)).body.name).toBe(
        'Original',
      );
    });

    it('preserves issue ordering including the database-dependent level issue', async () => {
      const body = {
        name: '',
        level: 'Not a real level',
        step_sheet_link: 'invalid',
        choreography_information: [{ category: 'Restart', description: '' }],
      };
      const expected = [
        { field: 'step_sheet_link', key: 'invalid_url' },
        { field: 'choreography_information.0.description', key: 'required' },
        { field: 'name', key: 'required' },
        { field: 'level', key: 'invalid_level' },
      ];
      const validation = await request(app).post('/api/choreographies/validate').send(body);
      const create = await request(app).post('/api/choreographies').send(body);
      expect(validation.status).toBe(400);
      expect(validation.body.issues).toEqual(expected);
      expect(create.status).toBe(400);
      expect(create.body.issues).toEqual(expected);
    });

    it('accepts valid data and ignores a completely empty information row', async () => {
      const response = await request(app)
        .post('/api/choreographies/validate')
        .send({
          name: 'Valid Dance',
          level: 'Beginner',
          choreography_information: [{ category: '', description: '' }],
        });
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ valid: true });
    });
  });

  it('returns 400 when name is missing', async () => {
    const res = await request(app).post('/api/choreographies').send({ level: 'Beginner' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/required/i);
  });

  it('returns 400 when level is missing', async () => {
    const res = await request(app).post('/api/choreographies').send({ name: 'No Level Dance' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/required/i);
  });

  it('returns 400 for an invalid level name', async () => {
    const res = await request(app)
      .post('/api/choreographies')
      .send({ name: 'Bad Level', level: 'Expert' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid level/i);
  });

  it('attaches multiple authors to the choreography', async () => {
    const create = await request(app)
      .post('/api/choreographies')
      .send({ name: 'Multi Author', level: 'Advanced', authors: ['Alice', 'Bob'] });

    expect(create.status).toBe(201);

    const res = await request(app).get(`/api/choreographies/${create.body.id}`);
    expect(res.body.authors.sort()).toEqual(['Alice', 'Bob']);
  });

  it('attaches tags and step_figures to the choreography', async () => {
    const create = await request(app)
      .post('/api/choreographies')
      .send({
        name: 'Tagged Dance',
        level: 'Beginner',
        tags: ['fun'],
        step_figures: ['Cha Cha', 'Mambo'],
      });

    const res = await request(app).get(`/api/choreographies/${create.body.id}`);
    expect(res.body.tags).toEqual(['fun']);
    expect(res.body.step_figures.sort()).toEqual(['Cha Cha', 'Mambo']);
  });

  it('creates and returns multiple categorized information entries', async () => {
    const created = await createChoreo({
      choreography_information: [
        { category: 'Restart', description: 'Restart at wall 4' },
        { category: 'New Category', description: 'Keep the hold for two counts' },
      ],
    });

    const choreography = await request(app).get(`/api/choreographies/${created.id}`);
    expect(choreography.body.choreography_information).toEqual([
      expect.objectContaining({ category: 'Restart', description: 'Restart at wall 4' }),
      expect.objectContaining({
        category: 'New Category',
        description: 'Keep the hold for two counts',
      }),
    ]);
    expect(choreography.body.choreography_information[0].id).toBeTypeOf('number');

    const categories = await request(app).get('/api/choreography-info-categories');
    expect(categories.body).toContain('New Category');
  });

  it('deletes a manual category only after its last choreography info is removed', async () => {
    const first = await createChoreo({
      name: 'First Dance',
      choreography_information: [{ category: 'Shared', description: 'First note' }],
    });
    const second = await createChoreo({
      name: 'Second Dance',
      choreography_information: [{ category: 'Shared', description: 'Second note' }],
    });

    await request(app)
      .put(`/api/choreographies/${first.id}`)
      .send({ name: 'First Dance', level: 'Beginner', choreography_information: [] });
    let categories = await request(app).get('/api/choreography-info-categories');
    expect(categories.body).toContain('Shared');

    await request(app)
      .put(`/api/choreographies/${second.id}`)
      .send({ name: 'Second Dance', level: 'Beginner', choreography_information: [] });
    categories = await request(app).get('/api/choreography-info-categories');
    expect(categories.body).not.toContain('Shared');
    expect(categories.body).toContain('Restart');
  });
});

// ---------------------------------------------------------------------------
// GET /api/choreographies/:id
// ---------------------------------------------------------------------------

describe('GET /api/choreographies/:id', () => {
  it('returns the choreography with enriched fields', async () => {
    const created = await createChoreo({ name: 'Find Me', level: 'Advanced', count: 48 });

    const res = await request(app).get(`/api/choreographies/${created.id}`);
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Find Me');
    expect(res.body.count).toBe(48);
    expect(res.body.level).toBe('ADVANCED');
    expect(Array.isArray(res.body.authors)).toBe(true);
  });

  it('returns 404 for a non-existent id', async () => {
    const res = await request(app).get('/api/choreographies/99999');
    expect(res.status).toBe(404);
  });

  it('does not parse an integer prefix from the requested id', async () => {
    const created = await createChoreo();
    const res = await request(app).get(`/api/choreographies/${created.id}suffix`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Choreography not found' });
  });

  it('reports invalid legacy values without silently dropping or changing them', async () => {
    const created = await createChoreo();
    await runQuery("UPDATE choreographies SET count = 'variable' WHERE id = ?", [created.id]);
    const res = await request(app).get(`/api/choreographies/${created.id}`);
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: 'Failed to fetch choreography' });
    expect(await allQuery('SELECT count FROM choreographies WHERE id = ?', [created.id])).toEqual([
      { count: 'variable' },
    ]);
    expect(
      (
        await request(app).put(`/api/choreographies/${created.id}`).send({
          name: 'Test Dance',
          level: 'Beginner',
          count: 64,
          wall_count: 4,
        })
      ).status,
    ).toBe(200);
    expect((await request(app).get(`/api/choreographies/${created.id}`)).body.count).toBe(64);
  });
});

// ---------------------------------------------------------------------------
// PUT /api/choreographies/:id
// ---------------------------------------------------------------------------

describe('PUT /api/choreographies/:id', () => {
  it('returns 404 before reporting missing or invalid input for an unknown choreography', async () => {
    const missingBody = await request(app).put('/api/choreographies/99999');
    const invalidBody = await request(app)
      .put('/api/choreographies/99999')
      .send({ name: '', level: 'Not a real level', step_sheet_link: 'invalid' });
    for (const response of [missingBody, invalidBody]) {
      expect(response.status).toBe(404);
      expect(response.body).toEqual({ error: 'Choreography not found' });
    }
  });

  it('rolls back changes when cleanup fails', async () => {
    const created = await createChoreo({ name: 'Original', authors: ['Original Author'] });
    await runQuery(
      "CREATE TEMP TRIGGER reject_author_cleanup BEFORE DELETE ON authors BEGIN SELECT RAISE(ABORT, 'Forced cleanup failure'); END",
    );
    try {
      const response = await request(app)
        .put(`/api/choreographies/${created.id}`)
        .send({ name: 'Changed', authors: ['New Author'] });
      expect(response.status).toBe(500);
      const after = await request(app).get(`/api/choreographies/${created.id}`);
      expect(after.body.name).toBe('Original');
      expect(after.body.authors).toEqual(['Original Author']);
    } finally {
      await runQuery('DROP TRIGGER reject_author_cleanup');
    }
  });

  it('rolls back changes when replacing choreography information fails', async () => {
    const created = await createChoreo({
      name: 'Original',
      authors: ['Original Author'],
      choreography_information: [{ category: 'Restart', description: 'Original' }],
    });
    await runQuery(
      "CREATE TEMP TRIGGER reject_choreography_info BEFORE INSERT ON choreography_information BEGIN SELECT RAISE(ABORT, 'Forced information failure'); END",
    );
    try {
      const response = await request(app)
        .put(`/api/choreographies/${created.id}`)
        .send({
          name: 'Changed',
          authors: ['New Author'],
          choreography_information: [{ category: 'Restart', description: 'Changed' }],
        });
      expect(response.status).toBe(500);
      const after = await request(app).get(`/api/choreographies/${created.id}`);
      expect(after.body.name).toBe('Original');
      expect(after.body.authors).toEqual(['Original Author']);
      expect(after.body.choreography_information).toEqual([
        expect.objectContaining({ category: 'Restart', description: 'Original' }),
      ]);
    } finally {
      await runQuery('DROP TRIGGER reject_choreography_info');
    }
  });

  it('updates basic fields', async () => {
    const created = await createChoreo({ name: 'Old Name', level: 'Beginner', count: 32 });

    const res = await request(app)
      .put(`/api/choreographies/${created.id}`)
      .send({ name: 'New Name', level: 'Intermediate', count: 64 });

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(created.id);
    expect(res.body.message).toMatch(/updated/i);

    const updated = await request(app).get(`/api/choreographies/${created.id}`);
    expect(updated.status).toBe(200);
    expect(updated.body.name).toBe('New Name');
    expect(updated.body.count).toBe(64);
    expect(updated.body.level).toBe('INTERMEDIATE');
  });

  it('replaces authors on update', async () => {
    const created = await createChoreo({
      name: 'Change Me',
      level: 'Beginner',
      authors: ['Alice'],
    });

    await request(app)
      .put(`/api/choreographies/${created.id}`)
      .send({ name: 'Change Me', level: 'Beginner', authors: ['Bob', 'Carol'] });

    const res = await request(app).get(`/api/choreographies/${created.id}`);
    expect(res.body.authors.sort()).toEqual(['Bob', 'Carol']);
  });

  it('replaces step_figures on update', async () => {
    const created = await createChoreo({
      name: 'Move Me',
      level: 'Beginner',
      step_figures: ['Mambo'],
    });

    await request(app)
      .put(`/api/choreographies/${created.id}`)
      .send({ name: 'Move Me', level: 'Beginner', step_figures: ['Cha Cha'] });

    const res = await request(app).get(`/api/choreographies/${created.id}`);
    expect(res.body.step_figures).toEqual(['Cha Cha']);
  });

  it('cleans up orphaned tags after update but preserves the step figure catalog', async () => {
    const created = await createChoreo({
      name: 'Cleanup On Update',
      level: 'Beginner',
      tags: ['old-tag'],
      step_figures: ['Old Figure'],
    });

    const update = await request(app)
      .put(`/api/choreographies/${created.id}`)
      .send({
        name: 'Cleanup On Update',
        level: 'Beginner',
        tags: ['new-tag'],
        step_figures: ['New Figure'],
      });

    expect(update.status).toBe(200);

    const tags = await request(app).get('/api/tags');
    const figures = await request(app).get('/api/step_figures');
    expect(tags.body).toEqual(['new-tag']);
    expect(figures.body).toEqual(['New Figure', 'Old Figure']);
  });

  it('cleans up orphaned levels after update to a different level', async () => {
    const addLevel = await request(app)
      .post('/api/levels')
      .send({ name: 'TEMP UPDATE LEVEL', value: 999 });
    expect(addLevel.status).toBe(201);

    const created = await createChoreo({
      name: 'Level Update',
      level: 'TEMP UPDATE LEVEL',
    });

    const update = await request(app).put(`/api/choreographies/${created.id}`).send({
      name: 'Level Update',
      level: 'Advanced',
    });

    expect(update.status).toBe(200);

    let levelNames = [];
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const levels = await request(app).get('/api/levels');
      levelNames = levels.body.map((l: { name: string }) => l.name);
      if (!levelNames.includes('TEMP UPDATE LEVEL')) {
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    expect(levelNames).not.toContain('TEMP UPDATE LEVEL');
    expect(levelNames).toContain('ADVANCED');
  });

  it('returns 404 for a non-existent choreography', async () => {
    const res = await request(app)
      .put('/api/choreographies/99999')
      .send({ name: 'Ghost', level: 'Beginner' });

    expect(res.status).toBe(404);
  });

  it('returns 503 with a retry hint while the database is restarting', async () => {
    const created = await createChoreo({ name: 'Retry Me', level: 'Beginner' });
    const restartSpy = vi
      .spyOn(databaseModule, 'restartAfterDatabaseResponse')
      .mockImplementation(() => {});
    const database = getDatabase();
    const originalRun = database.run;
    database.run = (...args) => {
      args.at(-1)(
        Object.assign(new Error('Database is restarting'), {
          code: DATABASE_RESTARTING_ERROR_CODE,
        }),
      );
      return database;
    };

    try {
      const res = await request(app)
        .put(`/api/choreographies/${created.id}`)
        .send({ name: 'Updated Dance', level: 'Beginner' });

      expect(res.status).toBe(503);
      expect(res.headers['retry-after']).toBe('3');
      expect(res.body.code).toBe(DATABASE_RESTARTING_ERROR_CODE);
      expect(res.body.error).toMatch(/may not have been saved/i);
      expect(restartSpy).toHaveBeenCalledTimes(1);
    } finally {
      database.run = originalRun;
      restartSpy.mockRestore();
    }
  });
});

// ---------------------------------------------------------------------------
// DELETE /api/choreographies/:id
// ---------------------------------------------------------------------------

describe('DELETE /api/choreographies/:id', () => {
  it('retains the choreography and its relationships if deletion fails', async () => {
    const created = await createChoreo({ authors: ['Original Author'], tags: ['Original Tag'] });
    await runQuery(
      "CREATE TEMP TRIGGER reject_choreography_delete BEFORE DELETE ON choreographies BEGIN SELECT RAISE(ABORT, 'Forced delete failure'); END",
    );
    try {
      const response = await request(app).delete(`/api/choreographies/${created.id}`);
      expect(response.status).toBe(500);
      const after = await request(app).get(`/api/choreographies/${created.id}`);
      expect(after.status).toBe(200);
      expect(after.body.authors).toEqual(['Original Author']);
      expect(after.body.tags).toEqual(['Original Tag']);
    } finally {
      await runQuery('DROP TRIGGER reject_choreography_delete');
    }
  });

  it('deletes a choreography and returns a message', async () => {
    const created = await createChoreo();

    const res = await request(app).delete(`/api/choreographies/${created.id}`);
    expect(res.status).toBe(200);
    expect(res.body.message).toMatch(/deleted/i);

    const get = await request(app).get(`/api/choreographies/${created.id}`);
    expect(get.status).toBe(404);
  });

  it('returns 404 for a non-existent choreography', async () => {
    const res = await request(app).delete('/api/choreographies/99999');
    expect(res.status).toBe(404);
  });

  it('cleans up orphaned authors on delete', async () => {
    await createChoreo({ name: 'With Author', level: 'Beginner', authors: ['Orphan Author'] });
    const created2 = await createChoreo({ name: 'Other', level: 'Beginner' });

    // Delete choreography that owns the author
    const firstId = (await request(app).get('/api/choreographies?limit=100')).body.data.find(
      (c: { name: string }) => c.name === 'With Author',
    ).id;
    await request(app).delete(`/api/choreographies/${firstId}`);

    const authors = await request(app).get('/api/authors');
    expect(authors.body).not.toContain('Orphan Author');

    // Other choreography still exists
    const get = await request(app).get(`/api/choreographies/${created2.id}`);
    expect(get.status).toBe(200);
  });

  it('cleans up orphaned tags and levels on delete but preserves the step figure catalog', async () => {
    const addLevel = await request(app)
      .post('/api/levels')
      .send({ name: 'TEMP DELETE LEVEL', value: 998 });
    expect(addLevel.status).toBe(201);

    const created = await createChoreo({
      name: 'Delete Cleanup',
      level: 'TEMP DELETE LEVEL',
      tags: ['to-delete-tag'],
      step_figures: ['To Delete Figure'],
    });

    const del = await request(app).delete(`/api/choreographies/${created.id}`);
    expect(del.status).toBe(200);

    const tags = await request(app).get('/api/tags');
    const figures = await request(app).get('/api/step_figures');
    const levels = await request(app).get('/api/levels');
    const levelNames = levels.body.map((l: { name: string }) => l.name);

    expect(tags.body).toEqual([]);
    expect(figures.body).toEqual(['To Delete Figure']);
    expect(levelNames).not.toContain('TEMP DELETE LEVEL');
    expect(levelNames).toContain('BEGINNER');
  });
});

// ---------------------------------------------------------------------------
// Database separation regression
// ---------------------------------------------------------------------------

describe('tags storage separation', () => {
  it('stores tags tables only in personal_data schema, not in main schema', async () => {
    const mainTables = await allQuery(
      `SELECT name
       FROM main.sqlite_master
       WHERE type = 'table'
         AND name IN ('tags', 'choreography_tags')`,
    );

    const personalTables = await allQuery<{ name: string }>(
      `SELECT name
       FROM personal_data.sqlite_master
       WHERE type = 'table'
         AND name IN ('tags', 'choreography_tags')`,
    );

    expect(mainTables).toEqual([]);
    expect(personalTables.map((row) => row.name).sort()).toEqual(['choreography_tags', 'tags']);
  });
});

// ---------------------------------------------------------------------------
// GET /api/choreographies/max-count
// ---------------------------------------------------------------------------

describe('GET /api/choreographies/max-count', () => {
  it('returns 0 when there are no choreographies', async () => {
    const res = await request(app).get('/api/choreographies/max-count');
    expect(res.status).toBe(200);
    expect(res.body.max_count).toBe(0);
  });

  it('returns the highest count value across all choreographies', async () => {
    await createChoreo({ name: 'Dance A', count: 32 });
    await createChoreo({ name: 'Dance B', count: 64 });
    await createChoreo({ name: 'Dance C', count: 48 });

    const res = await request(app).get('/api/choreographies/max-count');
    expect(res.body.max_count).toBe(64);
  });

  it('ignores choreographies with null count', async () => {
    await createChoreo({ name: 'No Count', count: undefined });
    await createChoreo({ name: 'With Count', count: 16 });

    const res = await request(app).get('/api/choreographies/max-count');
    expect(res.body.max_count).toBe(16);
  });
});

// ---------------------------------------------------------------------------
// GET /api/levels
// ---------------------------------------------------------------------------

describe('GET /api/levels', () => {
  it('returns canonical default levels sorted by value ascending', async () => {
    const res = await request(app).get('/api/levels');
    expect(res.status).toBe(200);
    const names = res.body.map((l: { name: string }) => l.name);
    const values = res.body.map((l: { value: number }) => l.value);
    expect(names).toEqual([
      'UNKNOWN',
      'ABSOLUTE BEGINNER',
      'EASY BEGINNER',
      'BEGINNER',
      'HIGH BEGINNER',
      'LOW IMPROVER',
      'EASY IMPROVER',
      'IMPROVER',
      'HIGH IMPROVER',
      'LOW INTERMEDIATE',
      'EASY INTERMEDIATE',
      'INTERMEDIATE',
      'HIGH INTERMEDIATE',
      'LOW ADVANCED',
      'EASY ADVANCED',
      'ADVANCED',
      'HIGH ADVANCED',
    ]);
    expect(values).toEqual([
      0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160,
    ]);
  });
});

// ---------------------------------------------------------------------------
// POST /api/levels
// ---------------------------------------------------------------------------

describe('POST /api/levels', () => {
  it('creates a new level and returns 201', async () => {
    const res = await request(app).post('/api/levels').send({ name: 'Pro' });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Pro');
    expect(res.body.id).toBeDefined();
    expect(res.body.value).toBe(170);
  });

  it('creates a new level with explicit value', async () => {
    const res = await request(app).post('/api/levels').send({ name: 'Novice', value: 5 });
    expect(res.status).toBe(201);
    expect(res.body.name).toBe('Novice');
    expect(res.body.value).toBe(5);

    const levels = await request(app).get('/api/levels');
    expect(levels.body.map((l: { name: string }) => l.name)).toEqual([
      'UNKNOWN',
      'Novice',
      'ABSOLUTE BEGINNER',
      'EASY BEGINNER',
      'BEGINNER',
      'HIGH BEGINNER',
      'LOW IMPROVER',
      'EASY IMPROVER',
      'IMPROVER',
      'HIGH IMPROVER',
      'LOW INTERMEDIATE',
      'EASY INTERMEDIATE',
      'INTERMEDIATE',
      'HIGH INTERMEDIATE',
      'LOW ADVANCED',
      'EASY ADVANCED',
      'ADVANCED',
      'HIGH ADVANCED',
      'Pro',
    ]);
  });

  it('returns 400 for an empty level name', async () => {
    const res = await request(app).post('/api/levels').send({ name: '' });
    expect(res.status).toBe(400);
  });

  it('returns 400 for a non-integer value', async () => {
    const res = await request(app).post('/api/levels').send({ name: 'Custom', value: 'abc' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/value must be an integer/i);
  });

  it('returns 400 for a duplicate level name', async () => {
    const res = await request(app).post('/api/levels').send({ name: 'Beginner' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/already exists/i);
  });

  it('keeps duplicate-name precedence for malformed values', async () => {
    const invalidValue = { toString: null };
    const duplicate = await request(app)
      .post('/api/levels')
      .send({ name: 'Beginner', value: invalidValue });
    const invalid = await request(app)
      .post('/api/levels')
      .send({ name: 'Bad Conversion', value: invalidValue });
    expect(duplicate.status).toBe(400);
    expect(duplicate.body.error).toMatch(/already exists/i);
    expect(invalid.status).toBe(500);
    expect(invalid.body.error).toBe('Failed to add level');
  });

  it('preserves integer-prefix parsing and non-string name errors', async () => {
    const parsed = await request(app)
      .post('/api/levels')
      .send({ name: 'Prefix', value: '12suffix' });
    const invalidName = await request(app).post('/api/levels').send({ name: 12 });
    expect(parsed.status).toBe(201);
    expect(parsed.body.value).toBe(12);
    expect(invalidName.status).toBe(500);
    expect(invalidName.body.error).toBe('Failed to add level');
  });
});

// ---------------------------------------------------------------------------
// GET /api/tags, /api/authors, /api/step_figures
// ---------------------------------------------------------------------------

describe('lookup endpoints', () => {
  it('GET /api/tags returns names of all tags sorted alphabetically', async () => {
    await createChoreo({ name: 'Dance A', tags: ['Waltz', 'Cha Cha'] });
    await createChoreo({ name: 'Dance B', tags: ['Mambo'] });

    const res = await request(app).get('/api/tags');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(['Cha Cha', 'Mambo', 'Waltz']);
  });

  it('GET /api/authors returns names of all authors sorted alphabetically', async () => {
    await createChoreo({ name: 'Dance A', authors: ['Zara', 'Alice'] });

    const res = await request(app).get('/api/authors');
    expect(res.body).toEqual(['Alice', 'Zara']);
  });

  it('GET /api/step_figures returns sorted step figure names', async () => {
    await createChoreo({ name: 'Dance A', step_figures: ['Rock Step', 'Cha Cha'] });

    const res = await request(app).get('/api/step_figures');
    expect(res.body).toEqual(['Cha Cha', 'Rock Step']);
  });
});

// ---------------------------------------------------------------------------
// Country codes — API returns raw codes, lookup via /api/country-codes
// ---------------------------------------------------------------------------

describe('Country codes in authors', () => {
  it('returns author names with country codes unchanged in the API response', async () => {
    const created = await createChoreo({
      name: 'International Dance',
      level: 'Beginner',
      authors: ['Bettina Haag (DE)', 'Swiss Author (CH)'],
    });

    const res = await request(app).get(`/api/choreographies/${created.id}`);
    expect(res.status).toBe(200);
    expect(res.body.authors).toEqual(['Bettina Haag (DE)', 'Swiss Author (CH)']);
  });

  it('returns author names unchanged in list endpoint', async () => {
    await createChoreo({
      name: 'Dance With Author Code',
      level: 'Beginner',
      authors: ['German Author (DE)'],
    });

    const res = await request(app).get('/api/choreographies');
    expect(res.status).toBe(200);
    const match = res.body.data.find((c: { name: string }) => c.name === 'Dance With Author Code');
    expect(match.authors).toEqual(['German Author (DE)']);
  });
});

describe('GET /api/country-codes', () => {
  it('returns a map of ISO codes to country names', async () => {
    const res = await request(app).get('/api/country-codes');
    expect(res.status).toBe(200);
    expect(typeof res.body).toBe('object');
    // Both 2-char and 3-char codes should be present
    expect(res.body['DE']).toBe('Germany');
    expect(res.body['DEU']).toBe('Germany');
    expect(res.body['CH']).toBe('Switzerland');
    expect(res.body['CHE']).toBe('Switzerland');
  });

  it('includes community aliases like IRE for Ireland', async () => {
    const res = await request(app).get('/api/country-codes');
    expect(res.status).toBe(200);
    // IRE => Ireland
    expect(res.body['IRE']).toBe('Ireland');
    expect(res.body['IE']).toBe('Ireland');
    expect(res.body['IRL']).toBe('Ireland');
    // UK => United Kingdom
    expect(res.body['UK']).toBe('United Kingdom');
    expect(res.body['GB']).toBe('United Kingdom');
    // INA => Indonesia
    expect(res.body['INA']).toBe('Indonesia');
    // BUL => Bulgaria
    expect(res.body['BUL']).toBe('Bulgaria');
    // WLS => United Kingdom
    expect(res.body['WLS']).toBe('United Kingdom');
  });
});

// ---------------------------------------------------------------------------
// GET /api/choreographies/duplicates
// ---------------------------------------------------------------------------

describe('GET /api/choreographies/duplicates', () => {
  it('returns empty array when no authors provided', async () => {
    const res = await request(app).get('/api/choreographies/duplicates?name=Test&level=Beginner');
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('returns empty array when no name provided', async () => {
    const res = await request(app).get(
      '/api/choreographies/duplicates?level=Beginner&authors[]=Alice',
    );
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it.each([
    {
      description: 'returns an empty array when the name does not match',
      name: 'Unique Dance',
      query: 'name=Other+Dance&level=Beginner&authors[]=Alice',
    },
    {
      description: 'does not match a different level',
      name: 'River Dance',
      query: 'name=River+Dance&level=Intermediate&authors[]=Alice',
    },
    {
      description: 'does not match when no authors overlap',
      name: 'River Dance',
      query: 'name=River+Dance&level=Beginner&authors[]=Bob',
    },
  ])('$description', async ({ name, query }) => {
    await createChoreo({ name, level: 'Beginner', authors: ['Alice'] });
    const res = await request(app).get(`/api/choreographies/duplicates?${query}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('detects a duplicate with same name, level, and overlapping author', async () => {
    const created = await createChoreo({
      name: 'River Dance',
      level: 'Beginner',
      authors: ['Alice'],
    });

    const res = await request(app).get(
      '/api/choreographies/duplicates?name=River+Dance&level=Beginner&authors[]=Alice',
    );
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
    expect(res.body[0].id).toBe(created.id);
    expect(res.body[0].name).toBe('River Dance');
    expect(res.body[0].level).toBe('BEGINNER');
    expect(res.body[0].authors).toContain('Alice');
  });

  it('is case-insensitive for name matching', async () => {
    await createChoreo({ name: 'River Dance', level: 'Beginner', authors: ['Alice'] });

    const res = await request(app).get(
      '/api/choreographies/duplicates?name=river+dance&level=Beginner&authors[]=Alice',
    );
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  it('excludes the choreography with the given exclude_id', async () => {
    const created = await createChoreo({
      name: 'River Dance',
      level: 'Beginner',
      authors: ['Alice'],
    });

    const res = await request(app).get(
      `/api/choreographies/duplicates?name=River+Dance&level=Beginner&authors[]=Alice&exclude_id=${created.id}`,
    );
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it('detects partial author overlap (one shared out of multiple)', async () => {
    await createChoreo({ name: 'River Dance', level: 'Beginner', authors: ['Alice', 'Carol'] });

    const res = await request(app).get(
      '/api/choreographies/duplicates?name=River+Dance&level=Beginner&authors[]=Alice&authors[]=Bob',
    );
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });

  it('finds the same CopperKnob reference independently of title, level and authors', async () => {
    const created = await createChoreo({
      name: 'Existing Dance',
      level: 'Beginner',
      step_sheet_link: 'https://www.copperknob.co.uk/stepsheets/ABC123/original',
    });
    const res = await request(app)
      .get('/api/choreographies/duplicates')
      .query({
        name: 'Different title',
        level: 'Intermediate',
        authors: ['Someone else'],
        step_sheet_link: 'https://copperknob.co.uk/stepsheets/abc123/other-slug',
      });
    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      expect.objectContaining({ id: created.id, name: 'Existing Dance', authors: [] }),
    ]);

    const bySource = await request(app).get('/api/choreographies/duplicates').query({
      copperknob_source_url: 'https://www.copperknob.co.uk/stepsheets/abc123/source',
    });
    expect(bySource.body).toHaveLength(1);
    expect(bySource.body[0].id).toBe(created.id);
  });

  it('unions both duplicate criteria without duplicates and excludes the edited dance', async () => {
    const source = 'https://www.copperknob.co.uk/stepsheets/ABC123/dance';
    const sameBoth = await createChoreo({
      name: 'River Dance',
      level: 'Beginner',
      authors: ['Alice'],
      step_sheet_link: source,
    });
    const sameRef = await createChoreo({
      name: 'Different',
      level: 'Intermediate',
      step_sheet_link: source,
    });
    const sameName = await createChoreo({
      name: 'River Dance',
      level: 'Beginner',
      authors: ['Alice'],
    });
    const query = {
      name: 'River Dance',
      level: 'Beginner',
      authors: ['Alice'],
      step_sheet_link: source,
    };
    const all = await request(app).get('/api/choreographies/duplicates').query(query);
    expect(all.body.map((dance: { id: number }) => dance.id).sort()).toEqual(
      [sameBoth.id, sameRef.id, sameName.id].sort(),
    );
    const excluded = await request(app)
      .get('/api/choreographies/duplicates')
      .query({
        ...query,
        exclude_id: sameBoth.id,
      });
    expect(excluded.body.map((dance: { id: number }) => dance.id).sort()).toEqual(
      [sameRef.id, sameName.id].sort(),
    );
  });

  it('does not match another reference or a non-CopperKnob URL', async () => {
    await createChoreo({ step_sheet_link: 'https://www.copperknob.co.uk/stepsheets/ABC123/dance' });
    for (const step_sheet_link of [
      'https://www.copperknob.co.uk/stepsheets/OTHER/dance',
      'https://example.com/stepsheets/ABC123/dance',
    ]) {
      const res = await request(app)
        .get('/api/choreographies/duplicates')
        .query({ step_sheet_link });
      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    }
  });
});
