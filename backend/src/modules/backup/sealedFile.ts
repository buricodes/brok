import { spawn, type ChildProcessByStdio } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { HOME, whatToPack } from './contents.ts';
import type { SavedBackup } from './types.ts';

const CIPHER = 'aes-256-gcm';
const MAGIC = Buffer.from('BROKBAK1');
const SALT_BYTES = 16;
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const KEY_BYTES = 32;
const SALT_START = MAGIC.length;
const NONCE_START = SALT_START + SALT_BYTES;
const HEAD_BYTES = NONCE_START + NONCE_BYTES;
const KEY_COST = { N: 1 << 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

type Packer = ChildProcessByStdio<null, Readable, null>;

const keyFrom = (password: unknown, salt: Buffer) =>
  crypto.scryptSync(String(password), salt, KEY_BYTES, KEY_COST);

const pack = (): Packer =>
  spawn('/usr/bin/tar', ['-czf', '-', '-C', HOME, ...whatToPack()], {
    stdio: ['ignore', 'pipe', 'ignore'],
  });

const writeSealed = (packer: Packer, cipher: crypto.CipherGCM, output: fs.WriteStream) =>
  new Promise<void>((resolve, reject) => {
    packer.on('error', reject);
    output.on('error', reject);
    packer.stdout.on('data', piece => {
      if (output.write(cipher.update(piece))) return;
      packer.stdout.pause();
      output.once('drain', () => packer.stdout.resume());
    });
    packer.on('close', code => {
      if (code) return reject(new Error('Could not pack the backup.'));
      const end = Buffer.concat([cipher.final(), cipher.getAuthTag()]);
      output.end(end, (error?: Error | null) => (error ? reject(error) : resolve()));
    });
  });

export async function lock(file: string, password: unknown): Promise<SavedBackup> {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const salt = crypto.randomBytes(SALT_BYTES);
  const nonce = crypto.randomBytes(NONCE_BYTES);
  const cipher = crypto.createCipheriv(CIPHER, keyFrom(password, salt), nonce);
  const unfinished = file + '.part';
  const output = fs.createWriteStream(unfinished);
  output.write(Buffer.concat([MAGIC, salt, nonce]));
  await writeSealed(pack(), cipher, output);
  fs.renameSync(unfinished, file);
  return { file, bytes: fs.statSync(file).size };
}

function readEnds(file: string) {
  const { size } = fs.statSync(file);
  const head = Buffer.alloc(HEAD_BYTES);
  const tag = Buffer.alloc(TAG_BYTES);
  const handle = fs.openSync(file, 'r');
  try {
    fs.readSync(handle, head, 0, HEAD_BYTES, 0);
    fs.readSync(handle, tag, 0, TAG_BYTES, Math.max(0, size - TAG_BYTES));
  } finally {
    fs.closeSync(handle);
  }
  if (size <= HEAD_BYTES + TAG_BYTES || !head.subarray(0, MAGIC.length).equals(MAGIC))
    throw new Error('That is not a Brok backup file.');
  return {
    salt: head.subarray(SALT_START, NONCE_START),
    nonce: head.subarray(NONCE_START),
    tag,
    lastByte: size - TAG_BYTES - 1,
  };
}

export async function unlock(file: string, password: unknown, target: string) {
  const { salt, nonce, tag, lastByte } = readEnds(file);
  const decipher = crypto.createDecipheriv(CIPHER, keyFrom(password, salt), nonce);
  decipher.setAuthTag(tag);
  try {
    const locked = fs.createReadStream(file, { start: HEAD_BYTES, end: lastByte });
    await pipeline(locked, decipher, fs.createWriteStream(target, { mode: 0o600 }));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOSPC')
      throw new Error('There is not enough free space to open this backup.');
    throw new Error('Wrong password, or the file is damaged.');
  }
}
