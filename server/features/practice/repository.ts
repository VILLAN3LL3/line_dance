import { allQuery, getQuery, runQuery, withTransaction } from '../../scripts/db.ts';
import type { WriteResult } from '../../scripts/db.ts';
import { effectiveLevelValue, personalLevelJoins } from '../choreographies/level-sql.ts';
import type { PracticeConfidence, PracticeRow } from './operations.ts';

export type PracticeLogEntry = {
  id: number;
  choreography_id: number;
  choreography_name: string;
  practiced_on: string;
  confidence: PracticeConfidence;
  note: string | null;
  song_id: number | null;
  song_title: string | null;
  /** Set when the entry put the dance on an interval step instead of recording a practice. */
  step: number | null;
};

export type NewPracticeEntry = {
  choreographyId: number;
  practicedOn: string;
  confidence: PracticeConfidence;
  songId: number | null;
  note: string | null;
};

export async function withPracticeTransaction<T>(action: () => T | Promise<T>): Promise<T> {
  return withTransaction('choreography', action);
}

export async function findExistingChoreographyIds(ids: number[]): Promise<number[]> {
  const rows = await allQuery<{ id: number }>(
    `SELECT id FROM choreographies WHERE id IN (${ids.map(() => '?').join(',')})`,
    ids,
  );
  return rows.map((row) => row.id);
}

export async function songBelongsToChoreography(
  choreographyId: number,
  songId: number,
): Promise<boolean> {
  const row = await getQuery<{ id: number }>(
    'SELECT id FROM choreography_songs WHERE choreography_id = ? AND id = ?',
    [choreographyId, songId],
  );
  return row !== undefined;
}

export async function insertEntry(entry: NewPracticeEntry): Promise<WriteResult> {
  return runQuery(
    `INSERT INTO personal_data.choreography_practice_log
       (choreography_id, practiced_on, confidence, song_id, note)
     VALUES (?, ?, ?, ?, ?)`,
    [entry.choreographyId, entry.practicedOn, entry.confidence, entry.songId, entry.note],
  );
}

export type BaselineDance = { id: number; learning_status: string | null };

export async function findBaselineDances(ids: number[]): Promise<BaselineDance[]> {
  return allQuery<BaselineDance>(
    `SELECT c.id, ls.status AS learning_status
     FROM choreographies c
     LEFT JOIN personal_data.choreography_learning_status ls ON ls.choreography_id = c.id
     WHERE c.id IN (${ids.map(() => '?').join(',')})`,
    ids,
  );
}

export async function insertBaselineEntry(
  choreographyId: number,
  practicedOn: string,
  step: number,
): Promise<WriteResult> {
  return runQuery(
    `INSERT INTO personal_data.choreography_practice_log
       (choreography_id, practiced_on, confidence, step)
     VALUES (?, ?, 'sure', ?)`,
    [choreographyId, practicedOn, step],
  );
}

const nameFilter = "LOWER(c.name) LIKE LOWER(?) ESCAPE '\\'";
const choreographyFilter = '(? IS NULL OR l.choreography_id = ?)';

/**
 * Learning a dance is its first practice: today, "sure". Dances that already have entries (a
 * practice or an interval step) keep them, so setting the status again never adds a second one.
 */
export async function insertFirstPracticeIfNone(
  choreographyId: number | string,
): Promise<WriteResult> {
  return runQuery(
    `INSERT INTO personal_data.choreography_practice_log (choreography_id, practiced_on, confidence)
     SELECT ?, date('now', 'localtime'), 'sure'
     WHERE NOT EXISTS (
       SELECT 1 FROM personal_data.choreography_practice_log WHERE choreography_id = ?
     )`,
    [choreographyId, choreographyId],
  );
}

export async function listEntries(
  limit: number,
  offset: number,
  namePattern: string,
  choreographyId: number | null,
): Promise<PracticeLogEntry[]> {
  return allQuery<PracticeLogEntry>(
    `SELECT l.id, l.choreography_id, c.name AS choreography_name, l.practiced_on, l.confidence,
            l.note, l.song_id, s.title AS song_title, l.step
     FROM personal_data.choreography_practice_log l
     JOIN choreographies c ON c.id = l.choreography_id
     LEFT JOIN choreography_songs s ON s.id = l.song_id
     WHERE ${nameFilter} AND ${choreographyFilter}
     ORDER BY l.practiced_on DESC, l.id DESC
     LIMIT ? OFFSET ?`,
    [namePattern, choreographyId, choreographyId, limit, offset],
  );
}

export async function countEntries(
  namePattern: string,
  choreographyId: number | null,
): Promise<number> {
  const row = await getQuery<{ total: number }>(
    `SELECT COUNT(*) AS total
     FROM personal_data.choreography_practice_log l
     JOIN choreographies c ON c.id = l.choreography_id
     WHERE ${nameFilter} AND ${choreographyFilter}`,
    [namePattern, choreographyId, choreographyId],
  );
  return row?.total ?? 0;
}

export async function deleteEntry(id: number): Promise<WriteResult> {
  return runQuery('DELETE FROM personal_data.choreography_practice_log WHERE id = ?', [id]);
}

/** Every learned dance, once per practice entry (or once with null entry columns). */
export async function listLearnedPracticeRows(): Promise<PracticeRow[]> {
  return allQuery<PracticeRow>(
    `SELECT ls.choreography_id, pl.id AS entry_id, pl.practiced_on, pl.confidence, pl.note,
            pl.step,
            COALESCE(${effectiveLevelValue}, 0) AS level_value
     FROM personal_data.choreography_learning_status ls
     JOIN choreographies c ON c.id = ls.choreography_id
     LEFT JOIN levels l ON l.id = c.level_id
     ${personalLevelJoins}
     LEFT JOIN personal_data.choreography_practice_log pl ON pl.choreography_id = ls.choreography_id
     WHERE ls.status = 'learned'`,
  );
}

/** Lowest level value shown in the flash card box; 0 (all levels) until it was configured. */
export async function getMinLevelValue(): Promise<number> {
  const row = await getQuery<{ min_level_value: number }>(
    'SELECT min_level_value FROM personal_data.practice_settings WHERE id = 1',
  );
  return row?.min_level_value ?? 0;
}

export async function saveMinLevelValue(minLevelValue: number): Promise<WriteResult> {
  return runQuery(
    `INSERT INTO personal_data.practice_settings (id, min_level_value) VALUES (1, ?)
     ON CONFLICT(id) DO UPDATE SET min_level_value = excluded.min_level_value`,
    [minLevelValue],
  );
}

export async function deleteOrphanedEntries(): Promise<WriteResult> {
  return runQuery(
    `DELETE FROM personal_data.choreography_practice_log
     WHERE choreography_id NOT IN (SELECT id FROM choreographies)`,
  );
}
