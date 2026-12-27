import { now } from '../../../lib/store.ts';
import * as Copies from '../copies/index.ts';
import { addCard, changeCard, changeCards } from '../looks/card.ts';
import { addLook, lookOf } from '../looks/keeping.ts';
import { pictureOf } from '../looks/picture.ts';
import { allFolders, folderOf, nameOfBot, saveFolders } from '../repository.ts';
import type { BotJob, Change, JobEnd } from '../types.ts';
import { counted } from './words.ts';

const MOST_MADE = 5000;

async function changeIn(folderId: string, beforeId: string, title: string): Promise<Change | null> {
  const folder = folderOf(folderId);
  const before = lookOf(folder, beforeId);
  if (!before) return null;
  return Copies.inTurn(folder, async () => {
    const tree = await Copies.takeCopy(folder);
    delete folder.open;
    saveFolders();
    if (!tree || tree === before.tree) return null;
    const made = [...(folder.made ?? []), ...(await Copies.newNames(folder, before.tree, tree))];
    folder.made = [...new Set(made)].slice(-MOST_MADE);
    return { folder, before, after: await addLook(folder, tree, title) };
  });
}

async function showChange(agentId: string, { folder, before, after }: Change, job: BotJob) {
  const files = await Copies.countChanges(folder, before.tree, after.tree);
  const isPicturing = !!folder.seen && job.shown === folder.id;
  changeCards(folder.id, ({ isOld }) => (isOld ? null : { isOld: true }));
  const rowId = addCard(agentId, {
    folderId: folder.id,
    folder: folder.name,
    before: before.id,
    after: after.id,
    title: job.title || `${nameOfBot(agentId)} changed ${counted(files, 'file', 'files')} in ${folder.name}`,
    files,
    tookMs: now() - job.at,
    isPicturing,
    ...(before.picture ? { pictureBefore: before.picture } : {}),
  });
  if (!isPicturing) return;
  const pictureAfter = await pictureOf(agentId, folder, after);
  changeCard(agentId, rowId, { isPicturing: false, ...(pictureAfter ? { pictureAfter } : {}) });
}

export async function changesOf(job: BotJob, title: string) {
  const changes: Change[] = [];
  for (const [folderId, { before }] of job.folders) {
    const change = before && (await changeIn(folderId, before, title).catch(() => null));
    if (change) changes.push(change);
  }
  return changes;
}

export async function showChanges(agentId: string, job: BotJob, changes: Change[], { isHidden }: JobEnd) {
  if (isHidden) return;
  for (const change of changes) await showChange(agentId, change, job).catch(() => {});
}

export async function closeLeftOver() {
  for (const folder of allFolders()) {
    if (!folder.open) continue;
    const { agentId, before, at } = folder.open;
    const job: BotJob = { at, title: '', folders: new Map([[folder.id, { before }]]), asked: new Map() };
    const title = `${nameOfBot(agentId)} was cut off in ${folder.name}`;
    const changes = await changesOf(job, title);
    await showChanges(agentId, { ...job, title }, changes, { worked: false, isHidden: false });
  }
}
