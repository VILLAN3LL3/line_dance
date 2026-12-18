export const DANCE_GROUPS_PATH = "/admin/dance-groups";
export const ARCHIVED_DANCE_GROUPS_PATH = `${DANCE_GROUPS_PATH}/archive`;
export const NEW_DANCE_GROUP_PATH = `${DANCE_GROUPS_PATH}/new`;

export const danceGroupPath = (groupId: number | string): string =>
  `${DANCE_GROUPS_PATH}/${groupId}`;
export const newCoursePath = (groupId: number | string): string =>
  `${danceGroupPath(groupId)}/courses/new`;
export const coursePath = (groupId: number | string, courseId: number | string): string =>
  `${danceGroupPath(groupId)}/courses/${courseId}`;
export const editCoursePath = (groupId: number | string, courseId: number | string): string =>
  `${coursePath(groupId, courseId)}/edit`;
