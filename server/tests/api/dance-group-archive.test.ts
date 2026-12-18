import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { setupTestDb, clearAllTables } from '../setup/testDb.ts';
import app from '../setup/testApp.ts';

beforeAll(async () => {
  await setupTestDb();
});

beforeEach(async () => {
  await clearAllTables();
});

const PAST = '2020-01-08';
const FUTURE = '2999-01-08';

async function createGroup(name = 'Archive Group'): Promise<number> {
  const res = await request(app).post('/api/dance-groups').send({ name });
  return res.body.id;
}

async function createCourse(groupId: number, name = 'Course'): Promise<number> {
  const res = await request(app)
    .post('/api/dance-courses')
    .send({ dance_group_id: groupId, semester: 'WS 2020', name });
  return res.body.id;
}

async function createSession(courseId: number, date: string): Promise<number> {
  const res = await request(app)
    .post('/api/sessions')
    .send({ dance_course_id: courseId, session_date: date });
  return res.body.id;
}

async function groupWithPassedCourse(): Promise<{
  groupId: number;
  courseId: number;
  sessionId: number;
}> {
  const groupId = await createGroup();
  const courseId = await createCourse(groupId);
  const sessionId = await createSession(courseId, PAST);
  return { groupId, courseId, sessionId };
}

describe('POST /api/dance-groups/:id/archive', () => {
  it('archives a group without courses', async () => {
    const groupId = await createGroup();
    const res = await request(app).post(`/api/dance-groups/${groupId}/archive`);
    expect(res.status).toBe(200);
    expect(res.body.archived_at).toEqual(expect.any(String));
    expect(res.body.can_archive).toBe(false);
  });

  it('archives a group whose courses have all passed', async () => {
    const { groupId } = await groupWithPassedCourse();
    const res = await request(app).post(`/api/dance-groups/${groupId}/archive`);
    expect(res.status).toBe(200);
  });

  it('rejects groups with a planned or running course', async () => {
    const groupId = await createGroup();
    const courseId = await createCourse(groupId);
    await createSession(courseId, PAST);
    await createSession(courseId, FUTURE);
    const res = await request(app).post(`/api/dance-groups/${groupId}/archive`);
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/running or planned/);
    expect((await request(app).get(`/api/dance-groups/${groupId}`)).body.archived_at).toBeNull();
  });

  it('rejects groups with a course that has no sessions yet', async () => {
    const groupId = await createGroup();
    await createCourse(groupId);
    const res = await request(app).post(`/api/dance-groups/${groupId}/archive`);
    expect(res.status).toBe(409);
  });

  it('returns 404 for a missing group and 409 when already archived', async () => {
    expect((await request(app).post('/api/dance-groups/999/archive')).status).toBe(404);
    const groupId = await createGroup();
    await request(app).post(`/api/dance-groups/${groupId}/archive`);
    expect((await request(app).post(`/api/dance-groups/${groupId}/archive`)).status).toBe(409);
  });
});

describe('POST /api/dance-groups/:id/reactivate', () => {
  it('reactivates an archived group and shows it in the active list again', async () => {
    const groupId = await createGroup();
    await request(app).post(`/api/dance-groups/${groupId}/archive`);
    const res = await request(app).post(`/api/dance-groups/${groupId}/reactivate`);
    expect(res.status).toBe(200);
    expect(res.body.archived_at).toBeNull();
    expect(res.body.can_archive).toBe(true);
    const list = await request(app).get('/api/dance-groups');
    expect(list.body.map((group: { id: number }) => group.id)).toContain(groupId);
  });

  it('returns 404 for a missing group and 409 for an active group', async () => {
    expect((await request(app).post('/api/dance-groups/999/reactivate')).status).toBe(404);
    const groupId = await createGroup();
    expect((await request(app).post(`/api/dance-groups/${groupId}/reactivate`)).status).toBe(409);
  });
});

describe('GET /api/dance-groups archive filter', () => {
  it('lists only active groups by default and only archived ones with archived=true', async () => {
    const active = await createGroup('Active');
    const archived = await createGroup('Archived');
    await request(app).post(`/api/dance-groups/${archived}/archive`);

    const activeList = await request(app).get('/api/dance-groups');
    expect(activeList.body.map((group: { id: number }) => group.id)).toEqual([active]);
    const archivedList = await request(app).get('/api/dance-groups?archived=true');
    expect(archivedList.body.map((group: { id: number }) => group.id)).toEqual([archived]);
  });

  it('reports can_archive per group', async () => {
    const free = await createGroup('Free');
    const busy = await createGroup('Busy');
    await createCourse(busy);
    const list = await request(app).get('/api/dance-groups');
    const flags = Object.fromEntries(
      list.body.map((group: { id: number; can_archive: boolean }) => [group.id, group.can_archive]),
    );
    expect(flags).toEqual({ [free]: true, [busy]: false });
  });

  it('keeps archived groups readable by id', async () => {
    const groupId = await createGroup();
    await request(app).post(`/api/dance-groups/${groupId}/archive`);
    const res = await request(app).get(`/api/dance-groups/${groupId}`);
    expect(res.status).toBe(200);
    expect(res.body.archived_at).toEqual(expect.any(String));
  });
});

describe('write protection of archived groups', () => {
  async function archivedSetup(): Promise<{
    groupId: number;
    courseId: number;
    sessionId: number;
  }> {
    const ids = await groupWithPassedCourse();
    const other = await createSession(ids.courseId, '2020-01-15');
    await request(app).post(`/api/dance-groups/${ids.groupId}/archive`);
    return { ...ids, sessionId: other };
  }

  it('rejects group changes', async () => {
    const { groupId } = await archivedSetup();
    for (const call of [
      request(app).put(`/api/dance-groups/${groupId}`).send({ name: 'Renamed' }),
      request(app)
        .put(`/api/dance-groups/${groupId}/max-level`)
        .send({ max_group_level_value: 10 }),
      request(app)
        .put(`/api/dance-groups/${groupId}/base-step-figures`)
        .send({ step_figure_ids: [] }),
    ]) {
      expect((await call).status).toBe(409);
    }
  });

  it('rejects course changes', async () => {
    const { groupId, courseId } = await archivedSetup();
    const create = await request(app)
      .post('/api/dance-courses')
      .send({ dance_group_id: groupId, semester: 'SS 2021', name: 'New' });
    expect(create.status).toBe(409);
    const update = await request(app).put(`/api/dance-courses/${courseId}`).send({ name: 'X' });
    expect(update.status).toBe(409);
    expect((await request(app).delete(`/api/dance-courses/${courseId}`)).status).toBe(409);
  });

  it('rejects session and assignment changes', async () => {
    const { courseId, sessionId } = await archivedSetup();
    const other = (await request(app).get(`/api/sessions?dance_course_id=${courseId}`)).body.find(
      (session: { id: number }) => session.id !== sessionId,
    );
    const calls = [
      request(app).post('/api/sessions').send({ dance_course_id: courseId, session_date: PAST }),
      request(app).put(`/api/sessions/${sessionId}`).send({ session_date: PAST }),
      request(app).delete(`/api/sessions/${sessionId}`),
      request(app)
        .post('/api/session-choreographies')
        .send({ session_id: sessionId, choreography_id: 1 }),
      request(app)
        .post('/api/sessions/reorder-contents')
        .send({ session_ids: [sessionId, other.id] }),
      request(app).post(`/api/sessions/${sessionId}/swap/${other.id}`),
    ];
    for (const call of calls) expect((await call).status).toBe(409);
  });

  it('allows the same changes again after reactivation', async () => {
    const { groupId, courseId } = await archivedSetup();
    await request(app).post(`/api/dance-groups/${groupId}/reactivate`);
    expect(
      (await request(app).put(`/api/dance-groups/${groupId}`).send({ name: 'Back' })).status,
    ).toBe(200);
    expect((await createSession(courseId, '2020-02-01')) > 0).toBe(true);
  });

  it('still allows deleting an archived group', async () => {
    const { groupId } = await archivedSetup();
    expect((await request(app).delete(`/api/dance-groups/${groupId}`)).status).toBe(200);
  });
});
