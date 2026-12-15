export const buildChoreographyViewPath = (id: number): string => `/choreographies/${id}`;
export const buildChoreographyEditPath = (id: number): string =>
  `${buildChoreographyViewPath(id)}/edit`;
