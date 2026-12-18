import { describe, expect, it } from 'vitest';
import { canArchiveGroup, toBerlinIsoDate } from '../../features/groups/operations.ts';
import type { CourseSessionRow } from '../../features/groups/operations.ts';

const today = '2026-06-15';
const row = (sessionDate: string | null, courseId = 1, groupId = 1): CourseSessionRow => ({
  dance_group_id: groupId,
  dance_course_id: courseId,
  session_date: sessionDate,
});

describe('canArchiveGroup', () => {
  it('allows groups without courses', () => {
    expect(canArchiveGroup([], 1, today)).toBe(true);
  });

  it('allows groups whose courses have only past sessions', () => {
    expect(canArchiveGroup([row('2026-06-14'), row('2026-01-01', 2)], 1, today)).toBe(true);
  });

  it('blocks a course without sessions because it is planned or running', () => {
    expect(canArchiveGroup([row('2026-01-01'), row(null, 2)], 1, today)).toBe(false);
  });

  it('blocks a session today or in the future', () => {
    expect(canArchiveGroup([row('2026-06-15')], 1, today)).toBe(false);
    expect(canArchiveGroup([row('2026-01-01'), row('2026-06-16')], 1, today)).toBe(false);
  });

  it('ignores time parts of session dates', () => {
    expect(canArchiveGroup([row('2026-06-14 23:59:59')], 1, today)).toBe(true);
    expect(canArchiveGroup([row('2026-06-15 00:00:00')], 1, today)).toBe(false);
  });

  it('only considers rows of the requested group', () => {
    expect(canArchiveGroup([row('2026-12-01', 5, 2), row('2026-01-01')], 1, today)).toBe(true);
  });
});

describe('toBerlinIsoDate', () => {
  it('uses the Berlin calendar day rather than the UTC day', () => {
    expect(toBerlinIsoDate(new Date('2026-06-14T22:30:00Z'))).toBe('2026-06-15');
    expect(toBerlinIsoDate(new Date('2026-01-14T22:30:00Z'))).toBe('2026-01-14');
  });
});
