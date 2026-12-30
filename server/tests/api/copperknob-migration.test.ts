import { afterEach, describe, expect, it } from 'vitest';
import sqlite3 from 'sqlite3';
import { allQuery, closeDatabase, runQuery, setDatabaseConnection } from '../../scripts/db.ts';
import { runChoreographyMigrations } from '../../migrations/choreography-migrations.ts';

afterEach(async () => {
  await closeDatabase();
});

describe('CopperKnob reference migration', () => {
  it('backfills recognized links and leaves unrelated or malformed links alone', async () => {
    setDatabaseConnection('choreography', new sqlite3.Database(':memory:'));
    await runQuery("ATTACH DATABASE ':memory:' AS personal_data");
    await runChoreographyMigrations();
    await runQuery('ALTER TABLE choreographies DROP COLUMN copperknob_ref');
    await runQuery('ALTER TABLE choreographies DROP COLUMN copperknob_source_url');
    await runQuery('DROP TABLE copperknob_requests');
    await runQuery("DELETE FROM schema_migrations WHERE id = '026_add_copperknob_integration'");

    for (const [name, link] of [
      ['valid', 'https://www.copperknob.co.uk/stepsheets/abc123/example'],
      ['numeric', 'https://copperknob.co.uk/stepsheets/123456/dance'],
      ['other', 'https://example.com/stepsheets/ABC123'],
      ['invalid', 'not a URL'],
      ['list', 'https://www.copperknob.co.uk/lists/123'],
    ]) {
      await runQuery(
        'INSERT INTO choreographies (name, level_id, step_sheet_link) VALUES (?, (SELECT id FROM levels LIMIT 1), ?)',
        [name, link],
      );
    }

    await runChoreographyMigrations();
    expect(await allQuery('SELECT name, copperknob_ref FROM choreographies ORDER BY id')).toEqual([
      { name: 'valid', copperknob_ref: 'ABC123' },
      { name: 'numeric', copperknob_ref: '123456' },
      { name: 'other', copperknob_ref: null },
      { name: 'invalid', copperknob_ref: null },
      { name: 'list', copperknob_ref: null },
    ]);
  });
});
