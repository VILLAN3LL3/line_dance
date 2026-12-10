/**
 * Creates and manages an in-memory SQLite database for integration tests.
 * Uses the real migration system so the schema always matches production.
 * Call setupTestDb() in beforeAll and clearAllTables() in beforeEach.
 */
import sqlite3 from 'sqlite3';
import type { Database } from 'sqlite3';
import { setDatabaseConnection } from '../../scripts/db.ts';
import type { WriteResult } from '../../scripts/db.ts';
import { runChoreographyMigrations } from '../../migrations/choreography-migrations.ts';
import { runDanceGroupsMigrations } from '../../migrations/dance-groups-migrations.ts';

let testDb: Database | null = null;

async function run(
  db: Database,
  sql: string,
  params: (string | number)[] = [],
): Promise<WriteResult> {
  return new Promise<WriteResult>((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
}

export async function setupTestDb(): Promise<Database> {
  testDb = new sqlite3.Database(':memory:');

  // Enable foreign key enforcement (OFF by default in SQLite)
  await run(testDb, 'PRAGMA foreign_keys = ON');

  // Inject the in-memory DB before running migrations so all runQuery calls
  // in the migration system target this instance instead of the real file.
  setDatabaseConnection('choreography', testDb);
  setDatabaseConnection('danceGroups', testDb);

  // The choreography schema expects an attached personal_data database.
  await run(testDb, `ATTACH DATABASE ':memory:' AS personal_data`);

  // Run real migrations in production order because dance-groups migrations
  // now read canonical level values from the choreography schema.
  await runChoreographyMigrations();
  await runDanceGroupsMigrations();

  return testDb;
}

export async function clearAllTables(): Promise<void> {
  if (!testDb) throw new Error('Test database has not been initialized');
  const db = testDb;
  const tables = [
    'group_base_step_figures',
    'session_choreographies',
    'sessions',
    'dance_courses',
    'trainers',
    'dance_groups',
  ];
  await tables.reduce<Promise<void>>(async (previous, table) => {
    await previous;
    await run(db, `DELETE FROM ${table}`);
  }, Promise.resolve());
  // Clear choreography tables — ordering respects FK constraints.
  // DELETE FROM choreographies cascades to choreography_authors and choreography_step_figures.
  await run(db, 'DELETE FROM choreographies');
  await run(db, 'DELETE FROM step_figure_components');
  await run(db, 'DELETE FROM step_figures');
  await run(db, 'DELETE FROM authors');
  await run(db, 'DELETE FROM personal_data.choreography_personal_levels');
  await run(db, 'DELETE FROM personal_data.choreography_learning_status');
  await run(db, 'DELETE FROM personal_data.choreography_favorite_songs');
  await run(db, 'DELETE FROM personal_data.choreography_practice_log');
  await run(db, 'DELETE FROM personal_data.practice_settings');
  // Reset autoincrement counters; sqlite_sequence is created on first insert,
  // so this is a no-op until data has been inserted.
  try {
    await run(db, 'DELETE FROM sqlite_sequence');
  } catch {
    // sqlite_sequence doesn't exist until the first autoincrement insert
  }
}
