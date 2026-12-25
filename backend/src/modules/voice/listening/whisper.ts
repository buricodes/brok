import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Platform from '../../../lib/platform.ts';

const TIMEOUT_MS = 120_000;
const HEADER_BYTES = 44;
const FORMAT_BYTES = 16;
const BYTES_PER_SAMPLE = 2;

const firstThere = (files: string[]) => files.find(file => fs.existsSync(file));
const WHISPER = firstThere(['/opt/homebrew/bin/whisper-cli', '/usr/local/bin/whisper-cli']);
const FFMPEG = firstThere(['/opt/homebrew/bin/ffmpeg', '/usr/local/bin/ffmpeg']);

export const USUAL_RATE = 16_000;
export const MODEL = process.env.BROK_WHISPER_MODEL || path.join(Platform.DATA, 'models/ggml-base.bin');
export const installed = () => !!WHISPER && fs.existsSync(MODEL);

const temporaryFile = (ending: string) =>
  path.join(os.tmpdir(), 'brok-stt-' + crypto.randomBytes(6).toString('hex') + ending);

export function wav(sound: Buffer, rate = USUAL_RATE) {
  const header = Buffer.alloc(HEADER_BYTES);
  header.write('RIFF', 0);
  header.writeUInt32LE(HEADER_BYTES - 8 + sound.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(FORMAT_BYTES, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(rate, 24);
  header.writeUInt32LE(rate * BYTES_PER_SAMPLE, 28);
  header.writeUInt16LE(BYTES_PER_SAMPLE, 32);
  header.writeUInt16LE(BYTES_PER_SAMPLE * 8, 34);
  header.write('data', 36);
  header.writeUInt32LE(sound.length, 40);
  return Buffer.concat([header, sound]);
}

function whisper(file: string, language?: string) {
  const spoken = language && language !== 'auto' ? language.split('-')[0]! : 'auto';
  const options = ['-m', MODEL, '-f', file, '-nt', '-np', '-t', '4', '-l', spoken];
  return new Promise<string>(resolve => {
    execFile(WHISPER!, options, { timeout: TIMEOUT_MS }, (_error, printed) =>
      resolve(
        String(printed || '')
          .replace(/\[[^\]]*\]/g, '')
          .replace(/\s+/g, ' ')
          .trim(),
      ),
    );
  });
}

export async function writeDownSound(sound: Buffer, language?: string, rate?: number) {
  const file = temporaryFile('.wav');
  fs.writeFileSync(file, wav(sound, rate));
  try {
    return await whisper(file, language);
  } finally {
    fs.rmSync(file, { force: true });
  }
}

const toWav = (source: string, target: string) =>
  new Promise<void>(resolve => {
    const options = ['-y', '-loglevel', 'error', '-i', source, '-ar', '16000', '-ac', '1', target];
    execFile(FFMPEG!, options, () => resolve());
  });

export async function writeDownFile(content: Buffer, mimeType?: string, language?: string) {
  const source = temporaryFile('.' + ((mimeType || '').split('/')[1]?.split(';')[0] || 'bin'));
  const target = temporaryFile('.wav');
  fs.writeFileSync(source, content);
  try {
    if (FFMPEG) await toWav(source, target);
    return fs.existsSync(target) ? await whisper(target, language) : '';
  } finally {
    fs.rmSync(source, { force: true });
    fs.rmSync(target, { force: true });
  }
}
