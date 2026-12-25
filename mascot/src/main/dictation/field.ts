import { writeLog } from '../lib/log.ts';
import { askMacLater, macHelper } from '../native/index.ts';
import type { Frame } from '../native/types.ts';

const EVERY_MS = 400;
const LONGEST_MS = 240_000;
const SLACK = 3;

interface Field extends Frame {
  role?: string;
}

const watched: { at: Field | null; pid: number; hasMoved: boolean; timer?: NodeJS.Timeout } = {
  at: null,
  pid: 0,
  hasMoved: false,
};

const readField = (pid: number) =>
  askMacLater('focused', { pid })
    .then(({ role, frame }): Field | null => (frame ? { role, ...frame } : null))
    .catch(() => null);

export const isSameField = (before: Field, now: Field) =>
  before.role === now.role &&
  Math.abs(before.x - now.x) <= SLACK &&
  Math.abs(before.w - now.w) <= SLACK &&
  before.y < now.y + now.h &&
  now.y < before.y + before.h;

async function look(pid: number) {
  if (!watched.at || watched.hasMoved) return;
  const now = await readField(pid);
  if (watched.pid !== pid || !now || isSameField(watched.at, now)) return;
  watched.hasMoved = true;
  writeLog('dictation field changed');
}

export const hasFieldMoved = () => watched.hasMoved;
export const stopWatchingField = () => clearInterval(watched.timer);

export function watchField(pid = 0) {
  stopWatchingField();
  Object.assign(watched, { at: null, pid, hasMoved: false, timer: undefined });
  if (!macHelper || !pid) return;
  const started = Date.now();
  readField(pid).then(field => {
    if (watched.pid === pid) watched.at = field;
  });
  watched.timer = setInterval(() => {
    if (Date.now() - started > LONGEST_MS) stopWatchingField();
    else look(pid);
  }, EVERY_MS);
}
