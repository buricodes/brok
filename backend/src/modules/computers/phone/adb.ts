import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

interface AdbOptions {
  serial?: string;
  asBytes?: boolean;
}

const PLACES = [
  '/opt/homebrew/bin/adb',
  '/usr/local/bin/adb',
  path.join(os.homedir(), 'Library/Android/sdk/platform-tools/adb'),
];
const ADB = PLACES.find(file => fs.existsSync(file)) || 'adb';
const ANSWER_MS = 20_000;
const MOST_BYTES = 64 * 1024 * 1024;
const NOT_INSTALLED =
  'Android tools are not installed. Ask the user to run `brew install android-platform-tools` in a terminal, then turn on USB debugging on the phone (Settings, About phone, tap Build number seven times, then Developer options, USB debugging) and plug it in.';
const NOT_ALLOWED =
  'The phone is plugged in but has not allowed this Mac yet. Ask the user to unlock it and tap Allow on the USB debugging prompt.';
const NO_PHONE = 'No Android phone is connected. Ask the user to plug it in with USB debugging on.';

const lastLine = (words: string) => words.trim().split('\n').pop();

export const adb = <Output extends string | Buffer = string>(
  given: string[],
  { serial, asBytes = false }: AdbOptions = {},
) =>
  new Promise<Output>((resolve, reject) =>
    execFile(
      ADB,
      [...(serial ? ['-s', serial] : []), ...given],
      { timeout: ANSWER_MS, maxBuffer: MOST_BYTES, encoding: asBytes ? 'buffer' : 'utf8' },
      (error, out, err) => {
        if (!error) resolve(out as Output);
        else if (error.code === 'ENOENT') reject(new Error(NOT_INSTALLED));
        else reject(new Error(lastLine(String(err || error.message))));
      },
    ),
  );

export const shell = (serial: string, ...command: string[]) => adb(['shell', ...command], { serial });
export const quote = (words: string) => "'" + String(words).replace(/'/g, "'\\''") + "'";

export async function listPhones() {
  const lines = (await adb(['devices', '-l'])).split('\n').slice(1);
  return lines.filter(line => line.trim());
}

export async function findPhone(serial?: string) {
  const phones = (await listPhones()).map(line => {
    const [id, state] = line.trim().split(/\s+/);
    return { id, state };
  });
  const ready = phones.filter(({ state }) => state === 'device');
  if (serial) {
    if (!ready.some(({ id }) => id === serial)) throw new Error(`Phone ${serial} is not connected.`);
    return serial;
  }
  const [first] = ready;
  if (first) return first.id!;
  throw new Error(phones.some(({ state }) => state === 'unauthorized') ? NOT_ALLOWED : NO_PHONE);
}
