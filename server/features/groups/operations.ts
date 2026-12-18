export type CourseSessionRow = {
  dance_group_id: number;
  dance_course_id: number;
  session_date: string | null;
};

const berlinDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Berlin',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function toBerlinIsoDate(date: Date): string {
  return berlinDate.format(date);
}

/**
 * A group can be archived once all of its courses have passed. Mirrors the client's course status:
 * a course without sessions is never passed, and a session today or later keeps it running.
 */
export function canArchiveGroup(
  rows: CourseSessionRow[],
  groupId: number,
  todayIso: string,
): boolean {
  return rows
    .filter((row) => row.dance_group_id === groupId)
    .every((row) => row.session_date !== null && row.session_date.slice(0, 10) < todayIso);
}
