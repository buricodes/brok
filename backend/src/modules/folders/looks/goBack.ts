import type { FolderLook } from '../../../../../shared/folders.ts';
import * as Copies from '../copies/index.ts';
import { workersIn } from '../jobs/current.ts';
import { folderOf, nameOfBot, saveFolders } from '../repository.ts';
import type { KeptFolder } from '../types.ts';
import { changeCards } from './card.ts';
import { addLook, lookNow, lookOf } from './keeping.ts';

type Tell = (agentId: string, text: string) => unknown;

const YOUR_OWN = 'Your own changes';
const GONE = 'That one is not kept any more.';

export function looksOf(folderId: string) {
  const { looks, now } = folderOf(folderId);
  const shown = looks.map(({ id, at, title, picture = '', files }): FolderLook => ({
    id,
    at,
    title,
    picture,
    files,
  }));
  return { now, looks: shown };
}

function requireNobodyWorks({ id }: KeptFolder) {
  const [worker] = workersIn(id);
  if (worker) throw new Error(`${nameOfBot(worker)} is still working in this folder. Stop it first.`);
}

async function put(folder: KeptFolder, lookId: string, isSure: boolean) {
  requireNobodyWorks(folder);
  const look = lookOf(folder, lookId);
  if (!look || !(await Copies.isKept(folder, look.tree))) throw new Error(GONE);
  const seen = await Copies.takeCopy(folder);
  if (!seen) throw new Error(`Brok cannot keep ${folder.name} as it is now, so it changed nothing.`);
  const covered = await Copies.wouldBeCovered(folder, seen, look.tree);
  const tree = covered.length ? await Copies.addTo(folder, covered) : seen;
  const isChangedByUser = tree !== lookNow(folder)?.tree;
  if (isChangedByUser && !isSure)
    return {
      needsYes: `You changed something in ${folder.name} yourself. That goes back too, but Brok keeps it.`,
    };
  if (isChangedByUser) await addLook(folder, tree, YOUR_OWN);
  await Copies.putBack(folder, tree, look.tree);
  folder.now = look.id;
  saveFolders();
  const placeOf = (id: string) => folder.looks.findIndex(each => each.id === id);
  changeCards(folder.id, ({ before, after }) => ({
    isUndone: placeOf(look.id) <= placeOf(before) && before !== after,
  }));
  return {};
}

export async function goTo(
  {
    agentId,
    folderId,
    lookId,
    isSure = false,
  }: { [key: string]: unknown } & {
    agentId: string;
    folderId: string;
    lookId: string;
    isSure?: boolean;
  },
  tell: Tell,
) {
  const folder = folderOf(folderId);
  const answer = await Copies.inTurn(folder, () => put(folder, lookId, isSure));
  if (!answer.needsYes)
    tell(
      agentId,
      `The user put ${folder.path} back to how it was at ${new Date(lookOf(folder, lookId)!.at).toLocaleString()}. Read the files again before you change them, and do not bring the undone work back unless they ask. If packages changed, install them again.`,
    );
  return answer;
}
