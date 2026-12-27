import fs from 'node:fs';
import { now, rid } from '../../../lib/store.ts';
import * as Copies from '../copies/index.ts';
import { allFolders, dropFolder, saveFolders } from '../repository.ts';
import type { KeptFolder, Look } from '../types.ts';

const KEEP_MS = 30 * 864e5;
const MOST_LOOKS = 60;

export const lookOf = (folder: KeptFolder, id: string) => folder.looks.find(look => look.id === id);
export const lookNow = (folder: KeptFolder) => lookOf(folder, folder.now);

export async function addLook(folder: KeptFolder, tree: string, title: string): Promise<Look> {
  const last = lookNow(folder);
  if (last?.tree === tree) return last;
  const look: Look = {
    id: rid('look_'),
    at: now(),
    tree,
    title,
    files: await Copies.countChanges(folder, last?.tree ?? '', tree),
  };
  await Copies.hold(folder, look.id, tree);
  folder.looks.push(look);
  folder.now = look.id;
  saveFolders();
  return look;
}

function dropPicture({ picture }: Look) {
  if (picture) fs.rmSync(picture, { force: true });
}

async function tidy(folder: KeptFolder) {
  const isOld = (look: Look, place: number) =>
    look.id !== folder.now && (now() - look.at > KEEP_MS || place < folder.looks.length - MOST_LOOKS);
  const old = folder.looks.filter(isOld);
  if (!old.length) return;
  folder.looks = folder.looks.filter(look => !old.includes(look));
  saveFolders();
  old.forEach(dropPicture);
  await Copies.letGo(
    folder,
    old.map(({ id }) => id),
  );
}

export async function tidyAll() {
  for (const folder of allFolders()) {
    if (fs.existsSync(folder.path)) {
      await Copies.inTurn(folder, () => tidy(folder)).catch(() => {});
      continue;
    }
    if (now() - (folder.looks.at(-1)?.at ?? 0) < KEEP_MS) continue;
    folder.looks.forEach(dropPicture);
    dropFolder(folder.id);
    await Copies.forgetCopy(folder);
  }
}
