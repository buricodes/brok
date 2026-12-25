import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../../lib/platform.ts';
import { MINUTE_MS } from '../time.ts';
import { nameFrom, WORK_FOLDER } from './folder.ts';
import { outputOf } from './program.ts';

const COPY_AGAIN_MS = 10 * MINUTE_MS;
const QUERY_MS = 6000;
const MAC_BROWSERS = [
  'BraveSoftware/Brave-Browser',
  'Google/Chrome',
  'Arc/User Data',
  'Microsoft Edge',
  'Vivaldi',
  'Comet',
  'Dia/User Data',
];
const LINUX_BROWSERS = [
  'BraveSoftware/Brave-Browser',
  'google-chrome',
  'chromium',
  'microsoft-edge',
  'vivaldi',
];
const HOME_FOLDER = path.join(Platform.HOME, Platform.MAC ? 'Library/Application Support' : '.config');
const BROWSER_FOLDERS = (Platform.MAC ? MAC_BROWSERS : LINUX_BROWSERS).map(name =>
  path.join(HOME_FOLDER, name),
);
type DataFile = 'History' | 'Favicons';
const copiedAt = new Map<string, number>();

const namesIn = (folder: string) => {
  try {
    return fs.readdirSync(folder);
  } catch {
    return [];
  }
};
const isProfile = (name: string) => name === 'Default' || /^Profile \d+$/.test(name);
const hasData = (profile: string) =>
  fs.existsSync(path.join(profile, 'History')) && fs.existsSync(path.join(profile, 'Favicons'));

export const profiles = () =>
  BROWSER_FOLDERS.flatMap(folder =>
    namesIn(folder)
      .filter(isProfile)
      .map(name => path.join(folder, name))
      .filter(hasData),
  );

export function copyOf(profile: string, name: DataFile) {
  const original = path.join(profile, name);
  const copy = path.join(WORK_FOLDER, `${nameFrom(original, 12)}-${name}`);
  const isFresh = Date.now() - (copiedAt.get(copy) || 0) <= COPY_AGAIN_MS;
  if (isFresh && fs.existsSync(copy)) return copy;
  try {
    fs.copyFileSync(original, copy);
    copiedAt.set(copy, Date.now());
    return copy;
  } catch {
    return null;
  }
}

export async function query(database: string, sql: string) {
  const output = await outputOf('sqlite3', ['-readonly', '-separator', '\t', database, sql], QUERY_MS);
  if (!output) return [];
  const lines = output.toString().split('\n').filter(Boolean);
  return lines.map(line => line.split('\t'));
}
