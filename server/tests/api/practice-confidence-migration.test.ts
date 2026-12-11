import { afterEach, describe, expect, it } from 'vitest';
import sqlite3 from 'sqlite3';
import { allQuery, closeDatabase, runQuery, setDatabaseConnection } from '../../scripts/db.ts';
import { runChoreographyMigrations } from '../../migrations/choreography-migrations.ts';

afterEach(async () => {
  await closeDatabase();
});

describe('practice confidence migration', () => {
  it('preserves old entries and their reset meaning, indexes and autoincrement sequence', async () => {
    setDatabaseConnection('choreography', new sqlite3.Database(':memory:'));
    await runQuery("ATTACH DATABASE ':memory:' AS personal_data");
    await runChoreographyMigrations();
    await runQuery('DROP TABLE personal_data.choreography_practice_log');
    await runQuery(`CREATE TABLE personal_data.choreography_practice_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT, choreography_id INTEGER NOT NULL,
      practiced_on TEXT NOT NULL, confidence TEXT NOT NULL DEFAULT 'sure'
        CHECK (confidence IN ('sure', 'unsure')),
      song_id INTEGER, note TEXT, step INTEGER
    )`);
    await runQuery(`CREATE INDEX personal_data.choreography_practice_log_dance
      ON choreography_practice_log (choreography_id, practiced_on)`);
    await runQuery(`INSERT INTO personal_data.choreography_practice_log
      (id, choreography_id, practiced_on, confidence, song_id, note, step) VALUES
      (1, 42, '2026-01-01', 'unsure', 5, 'restart', NULL),
      (2, 42, '2026-01-02', 'sure', NULL, NULL, 8),
      (10, 42, '2026-01-03', 'sure', NULL, NULL, NULL)`);
    await runQuery('DELETE FROM personal_data.choreography_practice_log WHERE id = 10');
    await runQuery(
      "DELETE FROM schema_migrations WHERE id = '024_add_forgotten_practice_confidence'",
    );

    await runChoreographyMigrations();
    expect(
      await allQuery('SELECT * FROM personal_data.choreography_practice_log ORDER BY id'),
    ).toEqual([
      {
        id: 1,
        choreography_id: 42,
        practiced_on: '2026-01-01',
        confidence: 'forgotten',
        song_id: 5,
        note: 'restart',
        step: null,
      },
      {
        id: 2,
        choreography_id: 42,
        practiced_on: '2026-01-02',
        confidence: 'sure',
        song_id: null,
        note: null,
        step: 8,
      },
    ]);
    await runQuery(`INSERT INTO personal_data.choreography_practice_log
      (choreography_id, practiced_on, confidence) VALUES (42, '2026-01-04', 'unsure')`);
    expect(
      await allQuery('SELECT id FROM personal_data.choreography_practice_log ORDER BY id'),
    ).toEqual([{ id: 1 }, { id: 2 }, { id: 11 }]);
    expect(await allQuery("PRAGMA personal_data.index_list('choreography_practice_log')")).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'choreography_practice_log_dance' }),
      ]),
    );
  });
});
