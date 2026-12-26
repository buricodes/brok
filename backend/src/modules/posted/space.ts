import fs from 'node:fs';
import path from 'node:path';
import type { SpaceFile } from '../../../../shared/postedCards.ts';
import * as Platform from '../../lib/platform.ts';
import { db, save } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import { Attention } from '../approvals/index.ts';
import * as Library from '../library/index.ts';
import { openCard } from './rows.ts';

const GB = 1024 ** 3;
const DAY_MS = 864e5;
const LEAST_FREE = 15 * GB;
const LEAST_SHARE = 0.05;
const MOST_FILES = 15;
const SMALLEST = 2 * 1024 ** 2;
const WORTH_ASKING = GB / 2;
const ASK_AGAIN_MS = 14 * DAY_MS;

export interface Disk {
  free: number;
  total: number;
}

export const isNearlyFull = ({ free, total }: Disk) => free < Math.min(LEAST_FREE, total * LEAST_SHARE);

function readDisk(): Disk {
  const { bavail, blocks, bsize } = fs.statfsSync(Platform.HOME);
  return { free: bavail * bsize, total: blocks * bsize };
}

function realPath(file: string) {
  try {
    return fs.realpathSync(file);
  } catch {
    return '';
  }
}
const isOurs = (file: string) =>
  [Library.LIBRARY, Library.MADE].some(folder => {
    const real = realPath(folder);
    return !!real && realPath(file).startsWith(real + path.sep);
  });

function factsOf(file: string) {
  try {
    const stat = fs.lstatSync(file);
    return stat.isFile() ? stat : null;
  } catch {
    return null;
  }
}

async function oldestLarge(): Promise<SpaceFile[]> {
  const pinned = new Set(db.settings.libraryPins);
  const items = (await Library.all(true)).filter(
    ({ id, kind }) => /picture|video/.test(kind) && !pinned.has(id),
  );
  const large = items.flatMap(({ file, name, kind }) => {
    const facts = file && isOurs(file) ? factsOf(file) : null;
    if (!file || !facts || facts.size < SMALLEST) return [];
    return [{ file, name, isFilm: kind === 'video', size: facts.size, madeAt: facts.mtimeMs }];
  });
  return large
    .sort((a, b) => b.size - a.size)
    .slice(0, MOST_FILES)
    .sort((a, b) => a.madeAt - b.madeAt);
}

const sizeOf = (files: { size: number }[]) => files.reduce((sum, { size }) => sum + size, 0);
const inGb = (size: number) => (size / GB).toFixed(1);

export async function showSpace(agentId: string) {
  const { free } = readDisk();
  const files = await oldestLarge();
  if (!files.length)
    return `${inGb(free)} GB is free on the user's computer. Brok keeps no large films or photos there, so there is nothing of ours to clear.`;
  Transcript.append(agentId, {
    kind: 'send-message',
    message: { type: 'space-card', space: { free, files } },
  });
  return `${inGb(free)} GB is free on the user's computer. A card in this chat lets the user move ${files.length} films and photos (${inGb(sizeOf(files))} GB) to the Trash, the oldest first. Say nothing more about it, and never delete files yourself to make room.`;
}

export async function askWhenFull(disk = readDisk()) {
  const lead = db.settings.mainAgentId;
  const { spaceAskedAt = 0 } = db.settings;
  if (!lead || !isNearlyFull(disk) || Date.now() - spaceAskedAt < ASK_AGAIN_MS) return false;
  const files = await oldestLarge();
  if (sizeOf(files) < WORTH_ASKING) return false;
  db.settings.spaceAskedAt = Date.now();
  save();
  await showSpace(lead);
  Attention.pushAlert({
    botId: lead,
    botName: db.agents[lead]?.name ?? 'Brok',
    title: 'Your computer is nearly full',
    message:
      'Your computer is nearly full. I put my old films and photos in our chat, so you can say what may go.',
    kind: 'info',
    level: 'attention',
  });
  return true;
}

export function clearSpace(agentId: string, id: string, count: number) {
  const { card, change } = openCard(agentId, id, 'space');
  if (card.moved) throw new Error('These are already in the Trash.');
  const chosen = card.files.slice(0, count);
  const present = chosen.filter(({ file, size }) => isOurs(file) && factsOf(file)?.size === size);
  if (!present.length) {
    change({ files: card.files.filter(({ file, size }) => factsOf(file)?.size === size) });
    throw new Error('Those files have changed or are gone already, so I took them off the list.');
  }
  Platform.trash(...present.map(({ file }) => file));
  const gone = present.filter(({ file }) => !factsOf(file));
  change({ moved: { files: gone.map(({ file }) => file), size: sizeOf(gone) } });
  Transcript.emitStateChanged('', ['library']);
}
