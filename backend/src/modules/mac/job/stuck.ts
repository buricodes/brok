import type { Step } from '../types.ts';
import { describeScreen } from './describeScreen.ts';
import type { Job, Report } from './types.ts';

const TELL_AFTER = 2;
const STOP_AFTER = 6;
const NEARBY = 20;
const SHOWS_IN_LIST = new Set(['press', 'open', 'focus', 'menu', 'place']);
const SHOWS_IN_PICTURE = new Set([...SHOWS_IN_LIST, 'click', 'drag', 'type', 'fill', 'key']);

const roughly = (at?: number) => (at === undefined ? undefined : Math.round(at / NEARBY));
const outline = ({ kind, n, name, text, keys, target, path, x, y }: Step) => [
  kind,
  n ?? name,
  text,
  keys,
  target,
  path,
  roughly(x),
  roughly(y),
];

function hasNoEffect(steps: Step[], picture: { isSame?: boolean } | null) {
  const changes = steps.filter(({ kind }) => SHOWS_IN_PICTURE.has(kind));
  return picture ? !!picture.isSame : changes.every(({ kind }) => SHOWS_IN_LIST.has(kind));
}

export function noteRepeats(job: Job, steps: Step[], picture: { isSame?: boolean } | null) {
  if (!steps.some(({ kind }) => SHOWS_IN_PICTURE.has(kind))) return;
  const now = { steps: JSON.stringify(steps.map(outline)), screen: describeScreen(job.screen) };
  const before = job.stuck;
  const isSameAgain =
    before?.steps === now.steps && before.screen === now.screen && hasNoEffect(steps, picture);
  job.stuck = { ...now, times: isSameAgain ? before.times + 1 : 1 };
}

const timesStuck = (job: Job) => job.stuck?.times ?? 0;
export const isStuck = (job: Job) => timesStuck(job) >= TELL_AFTER;

export const describeStuck = (job: Job) =>
  isStuck(job)
    ? `You have now done exactly this ${timesStuck(job)} times and the screen has not changed. Do not do it again: try another way, or finish and say what is in the way.`
    : '';

export const stuckReport = (job: Job): Report | null =>
  timesStuck(job) >= STOP_AFTER
    ? {
        done: false,
        report: `Stopped after doing the same thing ${timesStuck(job)} times with no change on the screen. Last thing: ${job.doing}. It is not certain what of it worked.`,
      }
    : null;
