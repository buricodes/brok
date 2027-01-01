import { plain } from '../../../../shared/shortCommands.ts';
import { isFinal, TEXT_ROLES } from '../../approvals/index.ts';
import { askHands } from '../hands.ts';
import type { ScreenItem, Step } from '../types.ts';
import { isDropdown } from './isDropdown.ts';
import type { Job } from './types.ts';

const COMES_WITHIN_MS = 5000;
const LOOK_EVERY_MS = 200;
const AFTER_OPEN = { patienceMs: 5000, changed: true };
const AFTER_CHANGE = { patienceMs: 2200, changed: true };
const NOW = { patienceMs: 0, changed: false };
const AT_REST = { patienceMs: 500, changed: false };
const TAKES_NAME = new Set(['press', 'focus', 'type']);
const CHANGES_SCREEN = new Set(['press', 'click', 'key', 'menu', 'place', 'quit']);

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export function noteUnseen(job: Job, { kind }: Step) {
  if (kind === 'open') job.unseen = 'opened';
  else if (CHANGES_SCREEN.has(kind)) job.unseen ||= 'changed';
}

function patienceNow({ unseen }: Job) {
  if (unseen === 'opened') return AFTER_OPEN;
  return unseen ? AFTER_CHANGE : AT_REST;
}

export async function lookAgain(job: Job, patience = NOW) {
  job.numbered ||= job.screen.items || [];
  const screen = await askHands('see', patience);
  job.screen = screen.error ? { app: '', items: [], running: [] } : screen;
}

export async function lookQuickly(job: Job) {
  await lookAgain(job, patienceNow(job));
  job.unseen = undefined;
}

const isOnTopOf = (one: ScreenItem, other: ScreenItem) =>
  Math.abs(one.x - other.x) <= Math.max(one.w, other.w) / 2 &&
  Math.abs(one.y - other.y) <= Math.max(one.h, other.h) / 2;

function onlyOne(found: ScreenItem[], name: string) {
  const [first, ...others] = found;
  if (!first) return null;
  if (others.every(other => isOnTopOf(first, other))) return first;
  throw new Error(`There are ${found.length} called “${name}” now. Use a number from the new list.`);
}

const nameOf = ({ role, label, value }: ScreenItem) =>
  label || (role === 'TextArea' ? String(value ?? '') : '');

function findByName({ screen }: Job, { kind, name }: Step) {
  const wanted = plain(String(name));
  if (!wanted) throw new Error('name needs the words on the control.');
  const usable = (screen.items || []).filter(
    item =>
      item.n !== undefined &&
      !item.off &&
      (kind === 'press' || TEXT_ROLES.has(item.role) || isDropdown(screen, item)),
  );
  const exact = usable.filter(item => plain(nameOf(item)) === wanted);
  const starting = usable.filter(item => plain(nameOf(item)).startsWith(`${wanted} `));
  return onlyOne(exact.length ? exact : starting, String(name));
}

async function waitForNamed(job: Job, step: Step): Promise<ScreenItem> {
  const until = Date.now() + COMES_WITHIN_MS;
  await lookQuickly(job);
  for (;;) {
    const item = findByName(job, step);
    if (item) return item;
    if (job.stopped || Date.now() >= until) throw new Error(`“${step.name}” did not come up.`);
    await pause(LOOK_EVERY_MS);
    await lookQuickly(job);
  }
}

function wordsBefore(items: ScreenItem[], item: ScreenItem) {
  const earlier = items.slice(0, items.indexOf(item));
  return earlier.findLast(({ label }) => label && label !== item.label)?.label;
}

function numberNow({ numbered, screen }: Job, given: number) {
  const before = numbered?.find(({ n }) => n === given);
  if (!before) throw new Error(`There is no [${given}] on this screen.`);
  const items = screen.items || [];
  const alike = items.filter(
    ({ n, role, label }) => n !== undefined && role === before.role && label === before.label,
  );
  const wasAfter = wordsBefore(numbered!, before);
  const same = alike.length > 1 ? alike.filter(item => wordsBefore(items, item) === wasAfter) : alike;
  if (same.length !== 1 || (alike.length > 1 && !wasAfter))
    throw new Error(`[${given}] is from the list before the screen changed. Use a number from the new list.`);
  return same[0]!.n;
}

export async function meetNamed(job: Job, { name, ...step }: Step): Promise<Step> {
  if (step.n !== undefined) return job.numbered ? { ...step, n: numberNow(job, Number(step.n)) } : step;
  if (name === undefined || !TAKES_NAME.has(step.kind)) return step;
  const { n, label, role } = await waitForNamed(job, { ...step, name });
  if (step.kind === 'press' && isFinal(label, { role, typed: job.typed }))
    throw new Error(`“${label}” is there now. Check the new list first, then press it by its number.`);
  return { ...step, n };
}
