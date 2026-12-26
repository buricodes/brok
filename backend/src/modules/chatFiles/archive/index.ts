import fs from 'node:fs';
import { open, type FileHandle } from 'node:fs/promises';
import path from 'node:path';
import type { Archive } from '../../../../shared/chatFiles.ts';
import { downloads, putInFreePlace } from '../../../lib/downloads.ts';
import { readDirectory, type PackedFile } from './directory.ts';
import { checkCanUnpack, unpack } from './unpack.ts';

const MOST_SHOWN = 5000;
const LONGEST_STEM = 120;
const LARGEST_SAVE = 2_000_000_000;
const LEFT_BY_MACS = /(^|\/)(__MACOSX\/|\.DS_Store$|\._)/;
const NOT_IN_NAMES = /[:\u0000-\u001f]/g;

function safeStep(step: string) {
  const { name, ext } = path.parse(step.replace(NOT_IN_NAMES, ' ').trim());
  return name.slice(0, LONGEST_STEM) + ext.slice(0, LONGEST_STEM);
}
const stepsOf = ({ path: name }: PackedFile) =>
  name
    .split(/[/\\]/)
    .map(safeStep)
    .filter(step => !['', '.', '..'].includes(step));

const isForPeople = (file: PackedFile) =>
  !file.path.endsWith('/') && !LEFT_BY_MACS.test(file.path) && stepsOf(file).length > 0;

async function withArchive<Answer>(
  file: string,
  use: (handle: FileHandle, files: PackedFile[]) => Promise<Answer> | Answer,
) {
  const handle = await open(file);
  try {
    return await use(handle, (await readDirectory(handle)).filter(isForPeople));
  } finally {
    await handle.close();
  }
}

export const readArchive = (file: string): Promise<Archive> =>
  withArchive(file, (_, files) => ({
    entries: files.slice(0, MOST_SHOWN).map(({ id, path: name, size }) => ({ id, path: name, size })),
    total: files.length,
    isLocked: files.some(({ isLocked }) => isLocked),
  }));

export const countIn = (file: string) => withArchive(file, (_, files) => files.length);

async function saveOne(handle: FileHandle, file: PackedFile, wanted: string) {
  const bytes = await unpack(handle, file);
  try {
    fs.mkdirSync(path.dirname(wanted), { recursive: true });
    return putInFreePlace(wanted, place => fs.writeFileSync(place, bytes, { flag: 'wx' }));
  } catch {
    throw new Error(`Could not save ${file.path}. Open the zip in Finder.`);
  }
}

async function saveTogether(handle: FileHandle, files: PackedFile[], name: string) {
  const folder = putInFreePlace(path.join(downloads(), name), place => fs.mkdirSync(place));
  try {
    for (const file of files) await saveOne(handle, file, path.join(folder, ...stepsOf(file)));
    return folder;
  } catch (problem) {
    fs.rmSync(folder, { recursive: true, force: true });
    throw problem;
  }
}

export const saveEntries = (file: string, ids?: number[]) =>
  withArchive(file, async (handle, files) => {
    const chosen = new Set(ids);
    const wanted = ids ? files.filter(({ id }) => chosen.has(id)) : files;
    const [first] = wanted;
    if (!first) throw new Error('Those files are not in the zip');
    wanted.forEach(checkCanUnpack);
    if (wanted.reduce((sum, { size }) => sum + size, 0) > LARGEST_SAVE)
      throw new Error('This is too much to save from here. Open the zip in Finder.');
    const saved =
      wanted.length === 1
        ? await saveOne(handle, first, path.join(downloads(), stepsOf(first).at(-1) ?? 'File'))
        : await saveTogether(handle, wanted, path.parse(file).name);
    return { saved: [saved], missing: 0 };
  });
