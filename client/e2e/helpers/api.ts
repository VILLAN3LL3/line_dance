import { APIRequestContext, expect } from "@playwright/test";

// The client has no @types/node; only env access is needed here.
declare const process: { env: Record<string, string | undefined> };

// Overridden in Docker, where the API is reachable as http://server:3001/api.
export const API_BASE = process.env.E2E_API_URL ?? "http://127.0.0.1:3101/api";

function expectOk(response: Awaited<ReturnType<APIRequestContext["post"]>>) {
  expect(response.ok()).toBeTruthy();
}

export async function createChoreographyViaApi(request: APIRequestContext, name: string) {
  const response = await request.post(`${API_BASE}/choreographies`, {
    data: {
      name,
      level: "Beginner",
      authors: ["E2E API Author"],
      tags: ["E2E-API"],
      step_figures: ["Vine"],
      count: 32,
      wall_count: 4,
    },
  });

  expectOk(response);
  const body = await response.json();
  return body.id as number;
}

export async function createDanceGroupViaApi(request: APIRequestContext, name: string) {
  const response = await request.post(`${API_BASE}/dance-groups`, {
    data: { name },
  });

  expectOk(response);
  const body = await response.json();
  return body.id as number;
}

export async function createTrainerViaApi(
  request: APIRequestContext,
  name: string,
  email: string,
  phone = "+1 555 000 0000",
) {
  const response = await request.post(`${API_BASE}/trainers`, {
    data: { name, email, phone },
  });

  expectOk(response);
  const body = await response.json();
  return body.id as number;
}

export async function createDanceCourseViaApi(
  request: APIRequestContext,
  danceGroupId: number,
  semester: string,
  startDate: string,
  trainerId?: number,
) {
  const response = await request.post(`${API_BASE}/dance-courses`, {
    data: {
      dance_group_id: danceGroupId,
      name: `E2E Course ${semester}`,
      semester,
      start_date: startDate,
      trainer_id: trainerId ?? null,
    },
  });

  expectOk(response);
  const body = await response.json();
  return body.id as number;
}

export async function createSessionViaApi(
  request: APIRequestContext,
  danceCourseId: number,
  sessionDate: string,
) {
  const response = await request.post(`${API_BASE}/sessions`, {
    data: {
      dance_course_id: danceCourseId,
      session_date: sessionDate,
    },
  });

  expectOk(response);
  const body = await response.json();
  return body.id as number;
}

export async function addSessionChoreographyViaApi(
  request: APIRequestContext,
  sessionId: number,
  choreographyId: number,
) {
  const response = await request.post(`${API_BASE}/session-choreographies`, {
    data: {
      session_id: sessionId,
      choreography_id: choreographyId,
    },
  });

  expectOk(response);
}

export async function updateGroupMaxLevelViaApi(
  request: APIRequestContext,
  danceGroupId: number,
  maxGroupLevelValue: number | null,
) {
  const response = await request.put(`${API_BASE}/dance-groups/${danceGroupId}/max-level`, {
    data: { max_group_level_value: maxGroupLevelValue },
  });

  expectOk(response);
}

export async function archiveDanceGroupViaApi(request: APIRequestContext, danceGroupId: number) {
  expectOk(await request.post(`${API_BASE}/dance-groups/${danceGroupId}/archive`));
}

export async function reactivateDanceGroupViaApi(request: APIRequestContext, danceGroupId: number) {
  expectOk(await request.post(`${API_BASE}/dance-groups/${danceGroupId}/reactivate`));
}

/** A group is archivable when all its courses only have past sessions. */
export async function createArchivableDanceGroupViaApi(request: APIRequestContext, name: string) {
  const groupId = await createDanceGroupViaApi(request, name);
  const courseId = await createDanceCourseViaApi(request, groupId, "WS2000", "2000-01-01");
  await createSessionViaApi(request, courseId, "2000-01-08");
  return groupId;
}

/** A group with a planned course (future session) cannot be archived. */
export async function createNonArchivableDanceGroupViaApi(
  request: APIRequestContext,
  name: string,
) {
  const groupId = await createDanceGroupViaApi(request, name);
  const courseId = await createDanceCourseViaApi(request, groupId, "WS2099", "2099-01-01");
  await createSessionViaApi(request, courseId, "2099-01-08");
  return groupId;
}

/** A learned dance without any practice entry: due right away, like a dance learned long ago. */
export async function createLearnedChoreographyWithoutPractice(
  request: APIRequestContext,
  name: string,
) {
  const id = await createChoreographyViaApi(request, name);
  const status = await request.put(`${API_BASE}/choreographies/${id}/learning-status`, {
    data: { status: "learned" },
  });
  expectOk(status);

  // Marking a dance as learned records its first practice; remove it again.
  const log = await request.get(`${API_BASE}/practice-log`, { params: { q: name } });
  expectOk(log);
  const { data } = (await log.json()) as { data: { id: number }[] };
  const deletions = await Promise.all(
    data.map((entry) => request.delete(`${API_BASE}/practice-log/${entry.id}`)),
  );
  deletions.forEach((response) => expectOk(response));
  return id;
}
