import type { FileHandle } from 'node:fs/promises';
import { promisify } from 'node:util';
import { inflateRaw } from 'node:zlib';
import { readPart, type PackedFile } from './directory.ts';

const STORED = 0;
const DEFLATED = 8;
const LARGEST_FILE = 300_000_000;
const HEADER_LENGTH = 30;
const inflate = promisify<Buffer, { maxOutputLength: number }, Buffer>(inflateRaw);

export function checkCanUnpack({ path, isLocked, method, size, packedSize }: PackedFile) {
  if (isLocked) throw new Error('This zip has a password. Open it in Finder.');
  if (method !== STORED && method !== DEFLATED)
    throw new Error(`${path} is packed in a way Brok cannot read. Open the zip in Finder.`);
  if (size > LARGEST_FILE || packedSize > LARGEST_FILE)
    throw new Error(`${path} is too big to save from here. Open the zip in Finder.`);
}

export async function unpack(handle: FileHandle, file: PackedFile) {
  checkCanUnpack(file);
  const header = await readPart(handle, file.startsAt, HEADER_LENGTH);
  const startsAt = file.startsAt + HEADER_LENGTH + header.readUInt16LE(26) + header.readUInt16LE(28);
  const packed = await readPart(handle, startsAt, file.packedSize);
  if (file.method === STORED) return packed;
  const whole = await inflate(packed, { maxOutputLength: Math.max(1, file.size) }).catch(() => null);
  if (whole?.length !== file.size) throw new Error(`${file.path} is damaged`);
  return whole;
}
