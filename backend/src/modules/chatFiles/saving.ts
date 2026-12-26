import fs from 'node:fs';
import { copyFile } from 'node:fs/promises';
import path from 'node:path';
import { downloads, putInFreePlace } from '../../lib/downloads.ts';

async function saveCopy(file: string) {
  const place = putInFreePlace(path.join(downloads(), path.basename(file)), free =>
    fs.writeFileSync(free, '', { flag: 'wx' }),
  );
  try {
    await copyFile(file, place);
    return place;
  } catch (problem) {
    fs.rmSync(place, { force: true });
    throw problem;
  }
}

export async function saveCopies(files: string[]) {
  const saved: string[] = [];
  for (const file of files) saved.push(await saveCopy(file));
  return saved;
}
