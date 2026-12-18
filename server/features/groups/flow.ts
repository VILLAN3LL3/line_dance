import type {
  BaseFiguresUpdate,
  BaseIdResult,
  GroupId,
  GroupListFilter,
  GroupNameResult,
  GroupUpdate,
  MaxIdResult,
  MaxLevelUpdate,
} from './validation.ts';
import * as groups from './repository.ts';
import type { Group } from './repository.ts';
import { listCourseSessionRows, setArchived } from './archive-repository.ts';
import { canArchiveGroup, toBerlinIsoDate } from './operations.ts';
import type { Figure } from '../step-figures/operations.ts';

const defaultBaseFigureNames = ['Hip Sway/Hip Bump', 'Kick', 'Run'];
export type GroupView = Group & { can_archive: boolean };
type GroupResult =
  | { error: 'name_required' | 'duplicate_name' | 'group_not_found' | 'group_archived' }
  | { value: GroupView | undefined };
type ArchiveError = 'group_not_found' | 'already_archived' | 'not_archived' | 'has_active_courses';
type ArchiveResult = { error: ArchiveError } | { value: GroupView };
type ArchiveChange = { error: ArchiveError } | { value: true };
type MaxLevel = { max_group_level_value: number | null };
type MaxResult =
  | {
      error: 'valid_group_id_required' | 'invalid_max_level' | 'group_not_found' | 'group_archived';
    }
  | { value: MaxLevel };
type BaseResult =
  | { error: 'invalid_group_id' | 'invalid_figure_ids' | 'base_group_not_found' | 'group_archived' }
  | { value: Figure[] };

async function withArchiveFlag(found: Group[]): Promise<GroupView[]> {
  const today = toBerlinIsoDate(new Date());
  const rows = found.some((group) => !group.archived_at) ? await listCourseSessionRows(null) : [];
  return found.map((group) => ({
    ...group,
    can_archive: !group.archived_at && canArchiveGroup(rows, group.id, today),
  }));
}

async function describeGroup(group: Group | undefined): Promise<GroupView | undefined> {
  return group ? (await withArchiveFlag([group]))[0] : undefined;
}

export async function getGroups({ archived }: GroupListFilter): Promise<GroupView[]> {
  return withArchiveFlag(await groups.listGroups(archived));
}

export async function getGroup(
  id: GroupId,
): Promise<{ value: GroupView } | { error: 'group_not_found' }> {
  const group = await describeGroup(await groups.findGroup(id));
  return group ? { value: group } : { error: 'group_not_found' };
}

export async function archiveGroup(id: GroupId): Promise<ArchiveResult> {
  const archived = await groups.withGroupTransaction<ArchiveChange>(async () => {
    const group = await groups.findGroup(id);
    if (!group) return { error: 'group_not_found' };
    if (group.archived_at) return { error: 'already_archived' };
    const rows = await listCourseSessionRows(group.id);
    if (!canArchiveGroup(rows, group.id, toBerlinIsoDate(new Date()))) {
      return { error: 'has_active_courses' };
    }
    await setArchived(group.id, true);
    return { value: true };
  });
  return 'error' in archived ? archived : getGroup(id);
}

export async function reactivateGroup(id: GroupId): Promise<ArchiveResult> {
  const reactivated = await groups.withGroupTransaction<ArchiveChange>(async () => {
    const group = await groups.findGroup(id);
    if (!group) return { error: 'group_not_found' };
    if (!group.archived_at) return { error: 'not_archived' };
    await setArchived(group.id, false);
    return { value: true };
  });
  return 'error' in reactivated ? reactivated : getGroup(id);
}

export async function createGroup(validation: GroupNameResult): Promise<GroupResult> {
  if ('error' in validation) return validation;
  const figures = await groups.findFiguresByNames(defaultBaseFigureNames);
  return groups.withGroupTransaction(async () => {
    const result = await groups.insertGroup(validation.value);
    if ('error' in result) return result;
    await groups.insertBaseFigures(
      result.id,
      figures.map((figure) => figure.id),
    );
    return { value: await describeGroup(await groups.findGroup(result.id)) };
  });
}

export async function updateGroup({ id, name: validation }: GroupUpdate): Promise<GroupResult> {
  if ('error' in validation) return validation;
  return groups.withGroupTransaction(async () => {
    const existing = await groups.findGroup(id);
    if (!existing) return { error: 'group_not_found' };
    if (existing.archived_at) return { error: 'group_archived' };
    const result = await groups.renameGroup(id, validation.value);
    if ('error' in result) return result;
    return { value: await describeGroup(await groups.findGroup(id)) };
  });
}

export async function getMaxLevel(id: MaxIdResult): Promise<MaxResult> {
  if ('error' in id) return id;
  const group = await groups.findGroup(id.value);
  if (!group) return { error: 'group_not_found' };
  return { value: { max_group_level_value: group.max_group_level_value ?? null } };
}

export async function updateMaxLevel(input: MaxLevelUpdate): Promise<MaxResult> {
  if ('error' in input) return input;
  const { id, level } = input.value;
  return groups.withGroupTransaction(async () => {
    const existing = await groups.findGroup(id);
    if (!existing) return { error: 'group_not_found' };
    if (existing.archived_at) return { error: 'group_archived' };
    await groups.setMaxLevel(id, level);
    const updated = await groups.findGroup(id);
    if (!updated) throw new Error('Group disappeared during max level update');
    return { value: { max_group_level_value: updated.max_group_level_value ?? null } };
  });
}

export async function getBaseFigures(id: BaseIdResult): Promise<BaseResult> {
  if ('error' in id) return id;
  if (!(await groups.findGroup(id.value))) return { error: 'base_group_not_found' };
  const ids = await groups.findBaseFigureIds(id.value);
  return { value: await groups.findFigures(ids) };
}

export async function updateBaseFigures(input: BaseFiguresUpdate): Promise<BaseResult> {
  if ('error' in input) return input;
  const { id, figures: validation } = input.value;
  const group = await groups.findGroup(id);
  if (!group) return { error: 'base_group_not_found' };
  if (group.archived_at) return { error: 'group_archived' };
  if ('exception' in validation) throw validation.exception;
  if ('error' in validation) return validation;

  const result = await groups.withGroupTransaction<
    { error: 'base_group_not_found' | 'group_archived' } | { value: number[] }
  >(async () => {
    const current = await groups.findGroup(id);
    if (!current) return { error: 'base_group_not_found' };
    if (current.archived_at) return { error: 'group_archived' };
    await groups.deleteBaseFigures(id);
    await groups.insertBaseFigures(id, validation.value);
    return { value: await groups.findBaseFigureIds(id) };
  });
  if ('error' in result) return result;
  return { value: await groups.findFigures(result.value) };
}

export async function deleteGroup(
  id: GroupId,
): Promise<{ value: true } | { error: 'group_not_found' }> {
  return (await groups.deleteGroup(id)) ? { value: true } : { error: 'group_not_found' };
}
