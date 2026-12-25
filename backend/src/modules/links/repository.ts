import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import type { KeptPreview } from './types.ts';

const FOLDER = path.join(Platform.DATA, 'links');
const KEEP_FILES_MS = 30 * 864e5;

const previewFile = (key: string) => path.join(FOLDER, `${key}.json`);
export const keyOf = (link: string) => crypto.createHash('sha1').update(link).digest('hex');
export const makeFolder = () => fs.mkdirSync(FOLDER, { recursive: true });

export function readPreview(key: string): KeptPreview | undefined {
  try {
    return JSON.parse(fs.readFileSync(previewFile(key), 'utf8')) as KeptPreview;
  } catch {
    return undefined;
  }
}
export const writePreview = (key: string, kept: KeptPreview) =>
  fs.writeFileSync(previewFile(key), JSON.stringify(kept));

export function writePicture(link: string, body: Buffer) {
  const key = keyOf(link);
  fs.writeFileSync(path.join(FOLDER, key), body);
  return key;
}
export function readPicture(key: string | null): Buffer | null {
  if (!key || !/^[0-9a-f]{40}$/.test(key)) return null;
  try {
    return fs.readFileSync(path.join(FOLDER, key));
  } catch {
    return null;
  }
}

function filesInFolder() {
  try {
    return fs.readdirSync(FOLDER);
  } catch {
    return [];
  }
}
function removeWhenOld(file: string) {
  try {
    if (Date.now() - fs.statSync(file).mtimeMs > KEEP_FILES_MS) fs.unlinkSync(file);
  } catch {}
}
export function removeOldFiles() {
  for (const name of filesInFolder()) removeWhenOld(path.join(FOLDER, name));
}
