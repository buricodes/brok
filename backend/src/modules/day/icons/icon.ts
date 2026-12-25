import fs from 'node:fs';
import * as Platform from '../../../lib/platform.ts';
import { HOUR_MS } from '../time.ts';
import { findAppIcon } from './appIcon.ts';
import { FOLDER, nameFrom, WORK_FOLDER } from './folder.ts';
import { findSiteIcon } from './siteIcon.ts';

const LOOK_AGAIN_MS = 6 * HOUR_MS;
const LONGEST_NAME = 120;
const missing = new Map<string, number>();
const searches = new Map<string, Promise<string | null>>();

const fileFor = (name: string) => `${FOLDER}/${nameFrom(name.toLowerCase(), 20)}.png`;

async function search(name: string, file: string) {
  fs.mkdirSync(WORK_FOLDER, { recursive: true });
  const isFound = (Platform.MAC && (await findAppIcon(name, file))) || (await findSiteIcon(name, file));
  return isFound ? file : null;
}

function searchOnce(name: string, file: string) {
  const running = searches.get(file);
  if (running) return running;
  const started = search(name, file)
    .catch(() => null)
    .finally(() => searches.delete(file));
  searches.set(file, started);
  return started;
}

export async function iconOf(given: string | null) {
  const name = String(given || '')
    .trim()
    .slice(0, LONGEST_NAME);
  if (!name) return null;
  const file = fileFor(name);
  if (fs.existsSync(file)) return file;
  const missedAt = missing.get(name.toLowerCase());
  if (missedAt && Date.now() - missedAt < LOOK_AGAIN_MS) return null;
  const found = await searchOnce(name, file);
  if (!found) missing.set(name.toLowerCase(), Date.now());
  return found;
}
