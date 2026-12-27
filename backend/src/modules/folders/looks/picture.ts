import fs from 'node:fs';
import path from 'node:path';
import { takeStill } from '../../film/index.ts';
import { PICTURES, saveFolders } from '../repository.ts';
import type { KeptFolder, Look } from '../types.ts';

export function keepPicture(name: string, picture: Buffer) {
  fs.mkdirSync(PICTURES, { recursive: true, mode: 0o700 });
  const file = path.join(PICTURES, `${name}.jpg`);
  fs.writeFileSync(file, picture);
  return file;
}

export async function pictureOf(agentId: string, folder: KeptFolder, look: Look) {
  if (look.picture || !folder.seen) return look.picture ?? '';
  const picture = await takeStill(agentId, folder.seen).catch((problem: Error) => {
    console.log(`no picture of ${look.id}: ${problem.message}`);
    return null;
  });
  if (!picture || folder.now !== look.id) return '';
  look.picture = keepPicture(look.id, picture);
  saveFolders();
  return look.picture;
}
