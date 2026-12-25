import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Platform from '../platform.ts';
import { mime } from './mime.ts';

const LARGEST_COUNTED_TEXT = 4e6;
const LARGEST_INLINE_BYTES = 1_500_000;
const INLINE_LONGEST_SIDE = 2048;
const INLINE_QUALITY = 85;

const isFolder = (file: string) => !!fs.statSync(file, { throwIfNoEntry: false })?.isDirectory();
const itemsIn = (folder: string) => fs.readdirSync(folder).filter(name => !name.startsWith('.')).length;

export function folder(asked: string) {
  if (!path.isAbsolute(asked) || !isFolder(asked)) throw new Error('Could not find that folder');
  try {
    return { path: asked, name: path.basename(asked) || asked, folder: true, items: itemsIn(asked) };
  } catch {
    throw new Error(
      'Brok is not allowed to open that folder. Turn it on in System Settings, Privacy & Security, Files & Folders.',
    );
  }
}

function pictureSize(file: string) {
  if (!mime(file).startsWith('image/')) return {};
  const size = Platform.imageSize(file, { headerOnly: true });
  return size?.width ? { width: size.width, height: size.height } : {};
}

function pastedWords(file: string, bytes: number) {
  const isPasted = /^Pasted text( \d+)?\.txt$/.test(path.basename(file));
  if (!isPasted || bytes >= LARGEST_COUNTED_TEXT) return {};
  const words = fs.readFileSync(file, 'utf8').match(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu);
  return words ? { words: words.length } : {};
}

interface Described {
  folder?: boolean;
  items?: number;
  size?: number;
  width?: number;
  height?: number;
  words?: number;
}

export function describe(file: string): Described {
  try {
    const stat = fs.statSync(file);
    if (stat.isDirectory()) return { folder: true, items: itemsIn(file) };
    return { size: stat.size, ...pictureSize(file), ...pastedWords(file, stat.size) };
  } catch {
    return {};
  }
}

export function attachedNote(paths: string[]) {
  const folders = paths.filter(isFolder);
  const files = paths.filter(file => !isFolder(file));
  const aboutFiles = files.length ? '\n\nAttached files: ' + files.join(', ') : '';
  const aboutFolders = folders.length
    ? "\n\nAttached folders (the user's real folders, not copies, so look inside them and be careful when changing anything):\n" +
      folders.join('\n')
    : '';
  return aboutFiles + aboutFolders;
}

function smallerCopy(picture: string) {
  const isSmallPicture =
    fs.statSync(picture).size <= LARGEST_INLINE_BYTES && /\.(png|jpe?g|gif|webp)$/i.test(picture);
  if (isSmallPicture) return null;
  const copy = path.join(os.tmpdir(), 'brok-img-' + crypto.randomBytes(6).toString('hex') + '.jpg');
  return Platform.shrinkImage(picture, copy, INLINE_LONGEST_SIDE, INLINE_QUALITY) ? copy : null;
}

export function inlineImage(picture: string) {
  const copy = smallerCopy(picture);
  const source = copy ?? picture;
  const url = `data:${mime(source)};base64,${fs.readFileSync(source).toString('base64')}`;
  if (copy) fs.rmSync(copy, { force: true });
  return url;
}
