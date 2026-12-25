import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import * as Files from '../../lib/files.ts';
import * as Box from '../computers/index.ts';
import { rid } from '../../lib/store.ts';
import type { Stats } from 'node:fs';
import type { Clip } from './types.ts';

const MB = 1e6;
const SIZE_LIMITS: Record<string, number> = {
  '.jpg': 5 * MB,
  '.jpeg': 5 * MB,
  '.png': 5 * MB,
  '.webp': 5 * MB,
  '.gif': 15 * MB,
  '.mp4': 512 * MB,
  '.mov': 512 * MB,
};
const COPIES = path.join(Files.UPLOADS, 'xposts');

const sizeLimit = (file: string) => SIZE_LIMITS[path.extname(file).toLowerCase()];
const modifiedAt = (stat: Stats) => Math.round(stat.mtimeMs);
export const canPost = (file: string) => !!sizeLimit(file);
export const isInside = (file: string, folder: string) => file.startsWith(folder + path.sep);

function newCopyPath(name: string) {
  const file = path.join(COPIES, rid('c_'), name);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  return file;
}

function locate(agentId: string, given: unknown) {
  const workFolder = path.join(Platform.DATA, 'bots', agentId);
  const expanded = String(given)
    .replace(/^~(?=\/)/, Platform.HOME)
    .replace(/^\/home\/box\/library(?=\/)/, Box.LIBRARY);
  const file = path.resolve(workFolder, expanded);
  const inLibrary = path.join(Box.LIBRARY, String(given));
  return !fs.existsSync(file) && fs.existsSync(inLibrary) ? inLibrary : file;
}

export async function prepareClip(agentId: string, given: unknown): Promise<Clip> {
  const { touchesSecret } = await import('../approvals/index.ts');
  const refuseSecrets = (file: string) => {
    if (touchesSecret(agentId, 'Read', { file_path: file }))
      throw new Error('That file holds passwords or keys, so it cannot go on X.');
  };
  const located = locate(agentId, given);
  refuseSecrets(located);
  if (!fs.existsSync(located)) throw new Error(`There is no file at ${given}.`);

  let file = fs.realpathSync(located);
  refuseSecrets(file);
  const { size } = fs.statSync(file);
  const limit = sizeLimit(file);
  const name = path.basename(file);
  if (!fs.statSync(file).isFile() || !limit)
    throw new Error(`X does not take this kind of file: ${name}. Use mp4, mov, gif, jpg, png or webp.`);
  if (size > limit) throw new Error(`${name} is too big for X (${Math.round(limit / MB)} MB at most).`);

  const library = fs.existsSync(Box.LIBRARY) ? fs.realpathSync(Box.LIBRARY) : '';
  if (!library || !isInside(file, library)) {
    const copy = newCopyPath(name);
    fs.copyFileSync(file, copy);
    file = copy;
  }
  const title = name.replace(/\.\w+$/, '').replace(/[_-]+/g, ' ');
  return { path: file, name: title.slice(0, 90), size, at: modifiedAt(fs.statSync(file)) };
}

export function isUnchanged(clip: Clip) {
  const stat = fs.statSync(clip.path, { throwIfNoEntry: false });
  return !!stat && stat.size === clip.size && modifiedAt(stat) === clip.at;
}

export function fileOfAttachment(url: string | undefined): string | null | undefined {
  const token = /\/files\/(sent-[0-9a-f]{16})\//.exec(url || '')?.[1];
  return token ? Files.servedPath(token) : null;
}

export function savePictureOf(url: string | undefined) {
  const [, type, data] = /^data:image\/(png|jpe?g|gif|webp);base64,(.+)$/.exec(url || '') || [];
  if (!data) return null;
  const file = newCopyPath(`picture.${type}`);
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
  return file;
}
