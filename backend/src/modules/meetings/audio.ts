import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { pipeline } from 'node:stream/promises';
import * as Platform from '../../lib/platform.ts';
import { settings } from './repository.ts';

export const RATE = 16_000;
export const BYTES_PER_SAMPLE = 2;

const FOLDER = path.join(Platform.DATA, 'meeting-audio');
const HEADER_BYTES = 44;
const ENDINGS = ['pcm', 'wav', 'm4a'];

const fileOf = (id: string, ending: string) => path.join(FOLDER, `${id}.${ending}`);
export const recordingOf = (id: string) => fileOf(id, 'pcm');
export const audioFile = (id: string) =>
  ['m4a', 'wav'].map(ending => fileOf(id, ending)).find(file => fs.existsSync(file)) || '';

export function recordedSecs(id: string) {
  try {
    return fs.statSync(recordingOf(id)).size / (RATE * BYTES_PER_SAMPLE);
  } catch {
    return 0;
  }
}

export function openRecording(id: string) {
  fs.mkdirSync(FOLDER, { recursive: true, mode: 0o700 });
  return fs.createWriteStream(recordingOf(id), { flags: 'a', mode: 0o600 });
}

function wavHeader(bytes: number) {
  const header = Buffer.alloc(HEADER_BYTES);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + bytes, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(RATE, 24);
  header.writeUInt32LE(RATE * BYTES_PER_SAMPLE, 28);
  header.writeUInt16LE(BYTES_PER_SAMPLE, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(bytes, 40);
  return header;
}

async function writeWav(recording: string, wav: string) {
  const out = fs.createWriteStream(wav, { mode: 0o600 });
  out.write(wavHeader(fs.statSync(recording).size));
  await pipeline(fs.createReadStream(recording), out);
}

const makeSmaller = (wav: string, smaller: string) =>
  new Promise<void>(resolve =>
    execFile('/usr/bin/afconvert', ['-f', 'm4af', '-d', 'aac', '-b', '32000', wav, smaller], error => {
      if (error) fs.rmSync(smaller, { force: true });
      else {
        fs.chmodSync(smaller, 0o600);
        fs.rmSync(wav, { force: true });
      }
      resolve();
    }),
  );

export async function packAudio(id: string, isWhole = true) {
  const recording = recordingOf(id);
  const wav = fileOf(id, 'wav');
  if (!fs.existsSync(recording)) return;
  if ((isWhole && !settings().keepAudio) || !fs.statSync(recording).size) {
    fs.rmSync(recording, { force: true });
    return;
  }
  await writeWav(recording, wav);
  if (isWhole) fs.rmSync(recording, { force: true });
  if (Platform.MAC) await makeSmaller(wav, fileOf(id, 'm4a'));
}

export function dropAudio(id: string) {
  for (const ending of ENDINGS) fs.rmSync(fileOf(id, ending), { force: true });
}
