/**
 * Creates and manages an in-memory SQLite database for choreography integration tests.
 * The schema mirrors the active choreography migration setup.
 * Call setupChoreographyTestDb() in beforeAll and clearChoreographyTables() in beforeEach.
 */
import sqlite3 from 'sqlite3';
import type { Database } from 'sqlite3';
import { setDatabaseConnection } from '../../scripts/db.ts';
import type { WriteResult } from '../../scripts/db.ts';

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

const DEFAULT_LEVELS = [
  { name: 'UNKNOWN', value: 0 },
  { name: 'ABSOLUTE BEGINNER', value: 10 },
  { name: 'EASY BEGINNER', value: 20 },
  { name: 'BEGINNER', value: 30 },
  { name: 'HIGH BEGINNER', value: 40 },
  { name: 'LOW IMPROVER', value: 50 },
  { name: 'EASY IMPROVER', value: 60 },
  { name: 'IMPROVER', value: 70 },
  { name: 'HIGH IMPROVER', value: 80 },
  { name: 'LOW INTERMEDIATE', value: 90 },
  { name: 'EASY INTERMEDIATE', value: 100 },
  { name: 'INTERMEDIATE', value: 110 },
  { name: 'HIGH INTERMEDIATE', value: 120 },
  { name: 'LOW ADVANCED', value: 130 },
  { name: 'EASY ADVANCED', value: 140 },
  { name: 'ADVANCED', value: 150 },
  { name: 'HIGH ADVANCED', value: 160 },
];

async function seedDefaultLevels(db: Database): Promise<void> {
  const placeholders = DEFAULT_LEVELS.map(() => '(?, ?)').join(', ');
  const params = DEFAULT_LEVELS.flatMap(({ name, value }) => [name, value]);
  await run(db, `INSERT OR IGNORE INTO levels (name, value) VALUES ${placeholders}`, params);
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS levels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  value INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS choreographies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  step_sheet_link TEXT,
  copperknob_source_url TEXT,
  copperknob_ref TEXT,
  demo_video_url TEXT,
  tutorial_video_url TEXT,
  count INTEGER,
  wall_count INTEGER,
  level_id INTEGER NOT NULL,
  creation_year INTEGER,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (level_id) REFERENCES levels(id)
);

CREATE TABLE IF NOT EXISTS copperknob_requests (
  requested_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS genres (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE
);

CREATE TABLE IF NOT EXISTS choreography_songs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  choreography_id INTEGER NOT NULL REFERENCES choreographies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  artist TEXT,
  youtube_url TEXT,
  spotify_url TEXT,
  note TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  bpm INTEGER,
  length_seconds INTEGER,
  genre_id INTEGER REFERENCES genres(id),
  is_ai_music INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS choreography_info_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL COLLATE NOCASE UNIQUE,
  is_seeded INTEGER NOT NULL DEFAULT 0 CHECK (is_seeded IN (0, 1))
);

CREATE TABLE IF NOT EXISTS choreography_information (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  choreography_id INTEGER NOT NULL REFERENCES choreographies(id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES choreography_info_categories(id),
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS authors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS choreography_authors (
  choreography_id INTEGER NOT NULL,
  author_id INTEGER NOT NULL,
  PRIMARY KEY (choreography_id, author_id),
  FOREIGN KEY (choreography_id) REFERENCES choreographies(id) ON DELETE CASCADE,
  FOREIGN KEY (author_id) REFERENCES authors(id)
);

CREATE TABLE IF NOT EXISTS step_figures (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS step_figure_components (
  parent_step_figure_id INTEGER NOT NULL,
  child_step_figure_id INTEGER NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (parent_step_figure_id, child_step_figure_id),
  FOREIGN KEY (parent_step_figure_id) REFERENCES step_figures(id) ON DELETE CASCADE,
  FOREIGN KEY (child_step_figure_id) REFERENCES step_figures(id) ON DELETE CASCADE,
  CHECK (parent_step_figure_id != child_step_figure_id)
);

CREATE TABLE IF NOT EXISTS choreography_step_figures (
  choreography_id INTEGER NOT NULL,
  step_figure_id INTEGER NOT NULL,
  PRIMARY KEY (choreography_id, step_figure_id),
  FOREIGN KEY (choreography_id) REFERENCES choreographies(id) ON DELETE CASCADE,
  FOREIGN KEY (step_figure_id) REFERENCES step_figures(id)
);

CREATE TABLE IF NOT EXISTS countries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  iso_2_code TEXT NOT NULL UNIQUE,
  iso_3_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS country_code_aliases (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  alias TEXT NOT NULL UNIQUE,
  country_id INTEGER NOT NULL REFERENCES countries(id)
);
`;

export async function setupChoreographyTestDb(): Promise<Database> {
  const db = new sqlite3.Database(':memory:');
  testDb = db;

  await run(testDb, 'PRAGMA foreign_keys = ON');

  // Attach a separate in-memory database for personal data (tags + saved filters)
  await run(testDb, "ATTACH DATABASE ':memory:' AS personal_data");

  await new Promise<void>((resolve, reject) => {
    db.exec(SCHEMA, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });

  // Create tables in the attached personal_data database
  await run(
    testDb,
    `CREATE TABLE IF NOT EXISTS personal_data.tags (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  )`,
  );
  await run(
    testDb,
    `CREATE TABLE IF NOT EXISTS personal_data.choreography_tags (
    choreography_id INTEGER NOT NULL,
    tag_id INTEGER NOT NULL,
    PRIMARY KEY (choreography_id, tag_id)
  )`,
  );
  await run(
    testDb,
    `CREATE TABLE IF NOT EXISTS personal_data.saved_filter_configurations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    filters_json TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`,
  );
  await run(
    testDb,
    `CREATE TABLE IF NOT EXISTS personal_data.choreography_ratings (
    choreography_id INTEGER PRIMARY KEY,
    rating INTEGER NOT NULL CHECK (rating >= 0 AND rating <= 5)
  )`,
  );
  await run(
    testDb,
    `CREATE TABLE IF NOT EXISTS personal_data.choreography_personal_levels (
    choreography_id INTEGER PRIMARY KEY,
    level_id INTEGER NOT NULL
  )`,
  );

  await run(
    testDb,
    `CREATE TABLE IF NOT EXISTS personal_data.choreography_learning_status (
    choreography_id INTEGER PRIMARY KEY,
    status TEXT NOT NULL CHECK (status IN ('wishlist', 'learned')),
    status_date TEXT
  )`,
  );

  await run(
    testDb,
    `CREATE TABLE IF NOT EXISTS personal_data.choreography_favorite_songs (
    choreography_id INTEGER PRIMARY KEY,
    song_id INTEGER NOT NULL
  )`,
  );

  await run(
    testDb,
    `CREATE TABLE IF NOT EXISTS personal_data.choreography_practice_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    choreography_id INTEGER NOT NULL,
    practiced_on TEXT NOT NULL,
    confidence TEXT NOT NULL DEFAULT 'sure' CHECK (confidence IN ('sure', 'unsure', 'forgotten')),
    song_id INTEGER,
    note TEXT,
    step INTEGER
  )`,
  );

  await run(
    testDb,
    `CREATE TABLE IF NOT EXISTS personal_data.practice_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    min_level_value INTEGER NOT NULL DEFAULT 0
  )`,
  );

  await seedDefaultLevels(testDb);

  // Populate test countries data (subset of commonly used countries)
  const testCountries = [
    ['DE', 'DEU', 'Germany'],
    ['CH', 'CHE', 'Switzerland'],
    ['IE', 'IRL', 'Ireland'],
    ['GB', 'GBR', 'United Kingdom'],
    ['ID', 'IDN', 'Indonesia'],
    ['BG', 'BGR', 'Bulgaria'],
    ['US', 'USA', 'United States'],
    ['FR', 'FRA', 'France'],
    ['CI', 'CIV', "Côte d'Ivoire"],
    ['PF', 'PYF', 'French Polynesia'],
  ];

  const countryPlaceholders = testCountries.map(() => '(?, ?, ?)').join(', ');
  await run(
    testDb,
    `INSERT OR IGNORE INTO countries (iso_2_code, iso_3_code, name) VALUES ${countryPlaceholders}`,
    testCountries.flat(),
  );

  // Seed community aliases
  await run(
    testDb,
    `INSERT OR IGNORE INTO country_code_aliases (alias, country_id)
     SELECT 'IRE', id FROM countries WHERE iso_2_code = 'IE'`,
  );
  await run(
    testDb,
    `INSERT OR IGNORE INTO country_code_aliases (alias, country_id)
     SELECT 'UK', id FROM countries WHERE iso_2_code = 'GB'`,
  );
  await run(
    testDb,
    `INSERT OR IGNORE INTO country_code_aliases (alias, country_id)
     SELECT 'INA', id FROM countries WHERE iso_2_code = 'ID'`,
  );
  await run(
    testDb,
    `INSERT OR IGNORE INTO country_code_aliases (alias, country_id)
     SELECT 'BUL', id FROM countries WHERE iso_2_code = 'BG'`,
  );
  await run(
    testDb,
    `INSERT OR IGNORE INTO country_code_aliases (alias, country_id)
     SELECT 'WLS', id FROM countries WHERE iso_2_code = 'GB'`,
  );

  setDatabaseConnection('choreography', testDb);
  return testDb;
}

export async function clearChoreographyTables(): Promise<void> {
  if (!testDb) throw new Error('Test database has not been initialized');
  // Delete choreography_tags from personal_data DB first (no cross-DB FK cascade)
  await run(testDb, 'DELETE FROM personal_data.choreography_tags');
  await run(testDb, 'DELETE FROM personal_data.choreography_ratings');
  await run(testDb, 'DELETE FROM personal_data.choreography_personal_levels');
  await run(testDb, 'DELETE FROM personal_data.choreography_learning_status');
  await run(testDb, 'DELETE FROM personal_data.choreography_favorite_songs');
  await run(testDb, 'DELETE FROM personal_data.choreography_practice_log');
  await run(testDb, 'DELETE FROM personal_data.practice_settings');
  await run(testDb, 'DELETE FROM choreography_songs');
  await run(testDb, 'DELETE FROM genres');
  await run(testDb, 'DELETE FROM choreography_information');
  await run(testDb, 'DELETE FROM choreography_info_categories');
  await run(
    testDb,
    `INSERT INTO choreography_info_categories (name, is_seeded)
     SELECT 'Restart', 1 UNION ALL SELECT 'Tag', 1 UNION ALL SELECT 'Ending', 1
     UNION ALL SELECT 'Intro', 1 UNION ALL SELECT 'Sequence', 1 UNION ALL SELECT 'Styling', 1`,
  );
  // Delete choreographies — FK ON DELETE CASCADE removes choreography_authors and choreography_step_figures
  await run(testDb, 'DELETE FROM choreographies');
  await run(testDb, 'DELETE FROM step_figure_components');
  await run(testDb, 'DELETE FROM authors');
  await run(testDb, 'DELETE FROM personal_data.tags');
  await run(testDb, 'DELETE FROM step_figures');
  // Note: Do NOT delete from countries table - it's a static lookup table

  try {
    await run(testDb, 'DELETE FROM personal_data.saved_filter_configurations');
  } catch {
    // Table may not exist in older test runs
  }

  try {
    await run(testDb, 'DELETE FROM sqlite_sequence');
  } catch {
    // sqlite_sequence doesn't exist until the first autoincrement insert
  }

  // Re-insert default levels so route handlers can look them up
  await seedDefaultLevels(testDb);
}
