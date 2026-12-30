import { allQuery, getQuery, runQuery, withTransaction } from '../../scripts/db.ts';

export async function findChoreographiesByRefs(
  refs: string[],
): Promise<{ id: number; name: string; copperknob_ref: string }[]> {
  if (!refs.length) return [];
  const placeholders = refs.map(() => '?').join(', ');
  return allQuery(
    `SELECT id, name, copperknob_ref FROM choreographies
     WHERE copperknob_ref IN (${placeholders}) ORDER BY id`,
    refs,
  );
}

export async function reserveRequest(clock: () => number = Date.now): Promise<boolean> {
  return withTransaction('choreography', async () => {
    const now = clock();
    await runQuery('DELETE FROM copperknob_requests WHERE requested_at <= ?', [now - 60_000]);
    const row = await getQuery<{ count: number }>(
      'SELECT COUNT(*) AS count FROM copperknob_requests',
    );
    if (!row) throw new Error('Unable to count CopperKnob requests');
    if (row.count >= 60) return false;
    await runQuery('INSERT INTO copperknob_requests (requested_at) VALUES (?)', [now]);
    return true;
  });
}
