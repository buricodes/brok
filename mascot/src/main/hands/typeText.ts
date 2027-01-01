import { wait } from '../lib/wait.ts';
import { lendClipboard } from './clipboard.ts';
import { putCursorIn } from './items.ts';
import { BUSY } from './limits.ts';
import { goesByMouse, keysInFront } from './pointBack.ts';
import type { Pressing, Typing } from './schema.ts';
import type { Result, Tools } from './types.ts';

const MODIFIER = /\b(cmd|command|ctrl|control|alt|option)\b/i;
const LONGEST_HOLD_MS = 5000;
const HOLD_CHECK_MS = 40;
const FIELD_REACH = 160;
const TYPED_AT_MOST = 180;
const TABLE_ROLES = new Set<string | undefined>(['Table', 'Cell', 'Grid']);
const SELECTED_AFTER_MS = 40;
const NEXT_CELL_MS = 40;
const NOT_YET = new Set<string | undefined>([undefined, '', 'WebArea']);
const NO_FIELD = 'Nothing is focused to type into. Use a focus step or give n.';
const LAST_LETTERS = 16;
const LOST =
  'The page did not take that text, or only part of it. Look at the field first, then type it again with replace.';
const FIELD_TRIES = 8;
const FIELD_EVERY_MS = 50;

const ONE_ROW = /^[^\n\t]*(\t[^\n\t]*)+\n?$/;

async function fillRow({ ask, job }: Tools, text: string): Result {
  const cells = text.replace(/\n$/, '').split('\t');
  for (const [place, cell] of cells.entries()) {
    const late = job.check();
    if (late) return late;
    if (cell) {
      const typed = await ask('type', { text: cell, pid: job.workingIn.pid });
      if (typed.error) return typed;
      if (typed.cut) return { error: `${BUSY} Only part of “${cell}” went in.`, cut: true };
    }
    const moved = await ask('key', { keys: place < cells.length - 1 ? 'tab' : 'return' });
    if (moved.error) return moved;
    await wait(NEXT_CELL_MS);
  }
  return { ok: true };
}

async function waitForField({ ask, job }: Tools) {
  let field = await ask('focused', { pid: job.workingIn.pid, mine: true });
  for (let tried = 0; tried < FIELD_TRIES && NOT_YET.has(field.role); tried++) {
    await wait(FIELD_EVERY_MS);
    field = await ask('focused', { pid: job.workingIn.pid, mine: true });
  }
  return field;
}

async function typeInFront(tools: Tools, { text, replace, html }: Typing, isUnsure = false): Result {
  const { ask, job } = tools;
  const problem = await job.ready();
  if (problem) return problem;
  const field = await waitForField(tools);
  if (isUnsure && !field.role) return { error: NO_FIELD };
  if (field.secure || field.secureInput) return { error: 'secure' };
  if (replace) {
    await ask('key', { keys: 'cmd+a' });
    await wait(SELECTED_AFTER_MS);
  }
  const late = job.check();
  if (late) return late;
  if (!html && TABLE_ROLES.has(field.role) && ONE_ROW.test(text)) return fillRow(tools, text);
  if (html || text.length > TYPED_AT_MOST || /[\n\t]/.test(text))
    return lendClipboard({ text, html }, () => ask('key', { keys: 'cmd+v' }));
  const result = await ask('type', { text, pid: job.workingIn.pid });
  return result.cut
    ? { error: `${BUSY} Only the first ${result.typed} of ${text.length} characters went in.`, cut: true }
    : result;
}

async function pointAtField({ ask, job }: Tools, n?: number | null) {
  if (typeof n === 'number') {
    const at = await ask('where', { n });
    return at.error ? undefined : job.pointer.go(at.x, at.y, 'type');
  }
  const { frame } = await ask('focused', { pid: job.workingIn.pid, mine: true });
  if (!frame) return job.pointer.feel('type');
  return job.pointer.go(frame.x + Math.min(frame.w / 2, FIELD_REACH), frame.y + frame.h / 2, 'type');
}

const onlyLetters = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, '');
const lastLine = (text: string) => text.trimEnd().split('\n').at(-1) || '';

async function hasArrived({ ask, job }: Tools, text: string) {
  const end = onlyLetters(lastLine(text)).slice(-LAST_LETTERS);
  for (let tried = 0; tried < FIELD_TRIES; tried++) {
    const { tail } = await ask('focused', { pid: job.workingIn.pid, mine: true });
    if (onlyLetters(tail || '').includes(end)) return true;
    await wait(FIELD_EVERY_MS);
  }
  return false;
}

export async function typeText(tools: Tools, typing: Typing): Result {
  const { ask, job } = tools;
  pointAtField(tools, typing.n ?? job.softFocus).catch(() => {});
  if (typing.html) return keysInFront(tools, () => typeInFront(tools, typing));
  const problem = await job.besideUser();
  if (problem) return problem;
  const into = typing.n ?? job.softFocus;
  const result = await ask('typeInto', {
    pid: job.workingIn.pid,
    text: typing.text,
    replace: !!typing.replace,
    ...(into === null ? {} : { n: into }),
  });
  if (result.error !== 'front') return result;
  if (result.isUnsure && /\n/.test(typing.text)) return { error: NO_FIELD };
  if (result.isLine && into !== null) {
    const placed = await putCursorIn(tools, into);
    if (!placed.ok) return placed;
  }
  const typed = await keysInFront(tools, () =>
    typeInFront(tools, { ...typing, html: undefined }, result.isUnsure),
  );
  return result.isLine && typed.ok && !(await hasArrived(tools, typing.text)) ? { error: LOST } : typed;
}

async function hold({ ask, job }: Tools, keys: string, ms: number): Result {
  const pid = job.workingIn.pid;
  const until = Date.now() + Math.min(LONGEST_HOLD_MS, ms);
  const pressed = await ask('key', { keys, pid, only: 'down' });
  if (pressed.error) return pressed;
  while (Date.now() < until && !job.interruption()) await wait(HOLD_CHECK_MS);
  return ask('key', { keys, pid, only: 'up' });
}

export async function pressKeys(tools: Tools, { keys, ms = 0, x, y }: Pressing): Result {
  const { ask, job } = tools;
  if (x !== undefined && y !== undefined) job.lastClick = { x, y };
  const byMouse = await goesByMouse(tools);
  if ((byMouse && ms <= 0) || MODIFIER.test(keys))
    return keysInFront(tools, () => ask('key', { keys }), byMouse);
  if (await job.isAside()) {
    if (job.isSharingApp()) return job.inFront(async () => (await job.ready()) || ask('key', { keys }));
    await ask('takeWindow');
    await wait(SELECTED_AFTER_MS);
  }
  const problem = await job.besideUser();
  if (problem) return problem;
  return ms > 0 ? hold(tools, keys, ms) : ask('key', { keys, pid: job.workingIn.pid });
}
