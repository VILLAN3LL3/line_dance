import { allQuery, getQuery, runQuery } from '../../scripts/db.ts';
import type { JsonValue } from '../../utils/json-input.ts';
import type { CourseSessionRow } from './operations.ts';

const dbName = 'danceGroups' as const;

export async function listCourseSessionRows(groupId: number | null): Promise<CourseSessionRow[]> {
  return allQuery<CourseSessionRow>(
    `SELECT dc.dance_group_id, dc.id AS dance_course_id, s.session_date
     FROM dance_courses dc
     LEFT JOIN sessions s ON s.dance_course_id = dc.id
     WHERE (? IS NULL OR dc.dance_group_id = ?)`,
    [groupId, groupId],
    dbName,
  );
}

export async function setArchived(id: number, archived: boolean): Promise<void> {
  await runQuery(
    `UPDATE dance_groups SET archived_at = ${archived ? 'CURRENT_TIMESTAMP' : 'NULL'} WHERE id = ?`,
    [id],
    dbName,
  );
}

async function isArchived(sql: string, id: JsonValue | number): Promise<boolean> {
  const row = await getQuery<{ archived_at: string | null }>(sql, [id], dbName);
  return Boolean(row?.archived_at);
}

export async function isCourseGroupArchived(courseId: JsonValue | number): Promise<boolean> {
  return isArchived(
    `SELECT dg.archived_at FROM dance_courses dc
     JOIN dance_groups dg ON dg.id = dc.dance_group_id WHERE dc.id = ?`,
    courseId,
  );
}

export async function isSessionGroupArchived(sessionId: JsonValue | number): Promise<boolean> {
  return isArchived(
    `SELECT dg.archived_at FROM sessions s
     JOIN dance_courses dc ON dc.id = s.dance_course_id
     JOIN dance_groups dg ON dg.id = dc.dance_group_id WHERE s.id = ?`,
    sessionId,
  );
}

export async function isAssignmentGroupArchived(
  assignmentId: JsonValue | number,
): Promise<boolean> {
  return isArchived(
    `SELECT dg.archived_at FROM session_choreographies sc
     JOIN sessions s ON s.id = sc.session_id
     JOIN dance_courses dc ON dc.id = s.dance_course_id
     JOIN dance_groups dg ON dg.id = dc.dance_group_id WHERE sc.id = ?`,
    assignmentId,
  );
}
