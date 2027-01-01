import { plain } from '../../../../shared/shortCommands.ts';
import type { ScreenItem, Step } from '../types.ts';
import { carryOut } from './carryOut.ts';
import { isDropdown } from './isDropdown.ts';
import { lookAgain, lookQuickly, meetNamed } from './named.ts';
import { resolveStep } from './resolveStep.ts';
import type { Job } from './types.ts';

const SHOWS_WITHIN_MS = 1200;
const LOOK_EVERY_MS = 150;
const FORGETS_LETTERS_MS = 1100;
const OPENS_IT = new Set(['press', 'focus', 'type']);
const KEEPS_IT = new Set(['look', 'read', 'wait']);
const RETURN = /^(return|enter)$/i;

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const isNear = (one: ScreenItem, other: ScreenItem) =>
  Math.abs(one.x - other.x) <= one.w && Math.abs(one.y - other.y) <= one.h;

function dropdownAt({ screen }: Job, step: Step) {
  const item = screen.items?.find(({ n }) => n !== undefined && n === step.n);
  return item && isDropdown(screen, item) ? item : undefined;
}

const sameOne = ({ screen }: Job, before: ScreenItem) =>
  screen.items?.find(item => item.label === before.label && isDropdown(screen, item) && isNear(item, before));

const shows = (item: ScreenItem | undefined, option: string) => {
  const value = plain(String(item?.value ?? ''));
  return value === plain(option) || value.startsWith(`${plain(option)} `);
};

async function pick(job: Job, before: ScreenItem, option: string) {
  const until = Date.now() + SHOWS_WITHIN_MS;
  const item = sameOne(job, before);
  if (!item) throw new Error(`“${before.label}” is not there any more. Use a number from the new list.`);
  const step = resolveStep(job, { kind: 'type', n: item.n, text: option });
  await carryOut(job, { ...step, kind: 'focus' });
  if (!job.stopped) await carryOut(job, step);
  while (!job.stopped) {
    await lookAgain(job);
    if (shows(sameOne(job, before), option)) return true;
    if (Date.now() >= until) return false;
    await pause(LOOK_EVERY_MS);
  }
  return false;
}

async function choose(job: Job, item: ScreenItem, option: string) {
  const isDone = shows(item, option) || (await pick(job, item, option));
  if (job.stopped) return '';
  if (isDone) {
    job.dropdown = { item, isChosen: true };
    return `chose “${sameOne(job, item)?.value || option}” in “${item.label}”`;
  }
  if (!shows(sameOne(job, item), String(item.value))) {
    await pause(FORGETS_LETTERS_MS);
    await pick(job, item, String(item.value));
  }
  job.dropdown = { item, isTried: true };
  throw new Error(
    `“${item.label}” has no option that starts with “${option}”. It still says “${item.value}”. To see its options press it again and look.`,
  );
}

function optionFor(job: Job, step: Step) {
  const { dropdown } = job;
  if (!dropdown || dropdown.isTried || step.n !== undefined) return '';
  if (step.kind === 'press') return step.name || '';
  return step.kind === 'type' && step.name === undefined ? step.text || '' : '';
}

export async function throughDropdown(job: Job, given: Step): Promise<string | null> {
  const option = optionFor(job, given);
  if (option && !job.dropdown!.isChosen) return choose(job, job.dropdown!.item, option);
  if (job.dropdown?.isChosen && given.kind === 'key' && RETURN.test(given.keys || ''))
    return 'not needed, the option is chosen';
  const before = job.dropdown;
  if (!KEEPS_IT.has(given.kind)) job.dropdown = undefined;
  if (!OPENS_IT.has(given.kind) || given.n === undefined || given.right) return null;
  if (job.unseen) await lookQuickly(job);
  const item = dropdownAt(job, await meetNamed(job, given));
  if (item && given.kind === 'type') return choose(job, item, String(given.text || ''));
  if (!item || (before?.isTried && before.item.label === item.label)) return null;
  job.dropdown = { item };
  return `“${item.label}” is a dropdown and says “${item.value}”. Choose an option by its name: press with name, or fill`;
}

export async function fillDropdown(job: Job, target: Step, option: string) {
  const item = dropdownAt(job, target);
  return item ? choose(job, item, option) : null;
}
