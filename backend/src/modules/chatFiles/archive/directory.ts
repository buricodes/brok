import type { FileHandle } from 'node:fs/promises';
import { wordsIn } from '../text.ts';

const END_MARK = 0x06054b50;
const ENTRY_MARK = 0x02014b50;
const END_LENGTH = 22;
const ENTRY_LENGTH = 46;
const LONGEST_COMMENT = 0xffff;
const TOO_BIG_FOR_ZIP = 0xffffffff;
const LARGEST_DIRECTORY = 20_000_000;
const LOCKED = 1;

export interface PackedFile {
  id: number;
  path: string;
  size: number;
  packedSize: number;
  method: number;
  startsAt: number;
  isLocked: boolean;
}

export async function readPart(handle: FileHandle, from: number, length: number) {
  const { buffer, bytesRead } = await handle.read(Buffer.alloc(length), 0, length, from);
  if (bytesRead < length) throw new Error('This zip is damaged');
  return buffer;
}

async function findDirectory(handle: FileHandle) {
  const { size } = await handle.stat();
  const length = Math.min(size, END_LENGTH + LONGEST_COMMENT);
  const tail = await readPart(handle, size - length, length);
  for (let at = length - END_LENGTH; at >= 0; at--) {
    if (tail.readUInt32LE(at) !== END_MARK) continue;
    const found = { length: tail.readUInt32LE(at + 12), startsAt: tail.readUInt32LE(at + 16) };
    if (found.startsAt === TOO_BIG_FOR_ZIP || found.length > LARGEST_DIRECTORY)
      throw new Error('This zip is too big to look into. Open it in Finder.');
    return found;
  }
  throw new Error('This zip is damaged');
}

export async function readDirectory(handle: FileHandle): Promise<PackedFile[]> {
  const { length, startsAt } = await findDirectory(handle);
  const directory = await readPart(handle, startsAt, length);
  const files: PackedFile[] = [];
  let at = 0;
  while (at + ENTRY_LENGTH <= length && directory.readUInt32LE(at) === ENTRY_MARK) {
    const nameEnd = at + ENTRY_LENGTH + directory.readUInt16LE(at + 28);
    files.push({
      id: files.length,
      path: wordsIn(directory.subarray(at + ENTRY_LENGTH, nameEnd)),
      size: directory.readUInt32LE(at + 24),
      packedSize: directory.readUInt32LE(at + 20),
      method: directory.readUInt16LE(at + 10),
      startsAt: directory.readUInt32LE(at + 42),
      isLocked: (directory.readUInt16LE(at + 8) & LOCKED) === LOCKED,
    });
    at = nameEnd + directory.readUInt16LE(at + 30) + directory.readUInt16LE(at + 32);
  }
  return files;
}
