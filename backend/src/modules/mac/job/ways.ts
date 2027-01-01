import { hideSecrets } from '../../../lib/secrets/index.ts';
import { db, now, save } from '../../../lib/store.ts';
import type { Step } from '../types.ts';
import { fenced } from './describeScreen.ts';
import type { Job } from './types.ts';

const MOST_WAYS = 40;
const LEAST_STEPS = 3;
const MOST_STEPS = 80;
const LONGEST_GOAL = 200;
const LONGEST_LABEL = 40;
const KEPT_FOR_MS = 60 * 24 * 3600_000;
const ALIKE_ENOUGH = 0.6;
const LEAST_SHARED = 2;
const LEAST_LETTERS = 3;
const TELLS_NOTHING = /^(scroll|click by|drag by|press something|focus something)/;
const SMALL_NUMBER = /^-?\d{0,3}(\.\d{1,3})?$/;
const NAMED_CONTROLS = new Set([
  'Button',
  'CheckBox',
  'RadioButton',
  'MenuButton',
  'MenuItem',
  'Option',
  'PopUpButton',
  'Switch',
  'TextField',
  'TextArea',
  'SearchField',
  'ComboBox',
]);
const SMALL_WORDS = new Set(
  'the and for with from into onto that this then please can you could would brok hey now just make sure also only use using not have has its our your'.split(
    ' ',
  ),
);

type MacWay = NonNullable<typeof db.macWays>[number];

const wordsOf = (goal: string) =>
  new Set(
    goal
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter(word => word.length >= LEAST_LETTERS && !SMALL_WORDS.has(word)),
  );

function likeness(one: string, other: string) {
  const [mine, theirs] = [wordsOf(one), wordsOf(other)];
  const shared = [...mine].filter(word => theirs.has(word)).length;
  return shared < LEAST_SHARED ? 0 : shared / new Set([...mine, ...theirs]).size;
}

function describeTarget(target = '') {
  if (!/^https?:/i.test(target)) return target.startsWith('/') ? '(a file)' : target;
  try {
    const { origin, pathname, searchParams } = new URL(target);
    const asked = [...new Set(searchParams.keys())].map(name => `${name}=(…)`).join('&');
    return `${origin}${pathname}${asked && `?${asked}`}`;
  } catch {
    return '(an address)';
  }
}

function describeText(goal: string, text = '') {
  const isKnown = SMALL_NUMBER.test(text) || goal.toLowerCase().includes(text.trim().toLowerCase());
  return isKnown ? `“${text}”` : '(text)';
}

const describeControl = ({ role = '', label = '' }: Step) =>
  NAMED_CONTROLS.has(role) && label && label.length <= LONGEST_LABEL
    ? `${role.toLowerCase()} “${label}”`
    : 'something';

const OUTLINES: Record<string, (step: Step, goal: string) => string> = {
  open: ({ target }) => `open ${describeTarget(target)}`,
  place: ({ screen }) => `place on ${screen || 'free'} screen`,
  press: step => `press ${describeControl(step)}`,
  focus: step => `focus ${describeControl(step)}`,
  type: ({ text }, goal) => `type ${describeText(goal, text)}`,
  key: ({ keys }) => `key ${keys}`,
  copy: () => 'copy the page',
  save: ({ text }) => `save ${text ? 'own words' : 'the page'} as a file`,
  menu: ({ path = [] }) => `menu ${path.join(' > ')}`,
  click: () => 'click by picture',
  drag: () => 'drag by picture',
  scroll: ({ dy = 0 }) => `scroll ${dy < 0 ? 'up' : 'down'}`,
};

export function noteWay(job: Job, step: Step) {
  const outline = OUTLINES[step.kind]?.(step, job.goal);
  if (outline) (job.way ||= []).push(hideSecrets(outline));
}

const freshWays = () => (db.macWays || []).filter(({ usedAt }) => now() - usedAt < KEPT_FOR_MS);

function bestFor(goal: string) {
  const [best] = freshWays()
    .map(way => ({ way, score: likeness(goal, way.goal) }))
    .sort((one, other) => other.score - one.score);
  return best && best.score >= ALIKE_ENOUGH ? best.way : null;
}

export function describeWay(job: Job) {
  const way = bestFor(job.goal);
  if (!way) return '';
  job.followsWay = way.id;
  return `\nYou did a job like this before, and it worked. This is only a hint from then: do what the goal says now, use the names and numbers of now, and leave out detours.\n${fenced(`Asked then: ${way.goal}\nApp: ${way.app}\nSteps: ${way.steps.join(' · ')}`)}`;
}

function shorterOf(before: MacWay | undefined, steps: string[]) {
  return before && before.steps.length <= steps.length ? before.steps : steps;
}

const isTelling = (steps: string[]) =>
  steps.length <= MOST_STEPS && steps.filter(step => !TELLS_NOTHING.test(step)).length >= LEAST_STEPS;

export function rememberWay(job: Job, isDone: boolean) {
  const { way: steps = [], followsWay } = job;
  const goal = hideSecrets(job.hearing?.said || job.goal).slice(0, LONGEST_GOAL);
  const before = freshWays().find(({ id }) => id === followsWay);
  const others = freshWays().filter(way => way !== before);
  const isWorthIt = isDone && !job.saidNo && isTelling(steps);
  if (!isWorthIt && (!before || isDone || job.stopped)) return;
  const kept = isWorthIt
    ? [
        {
          id: job.id,
          goal,
          app: job.screen.app || '',
          steps: shorterOf(before, steps),
          usedAt: now(),
        },
      ]
    : [];
  db.macWays = [...kept, ...others].slice(0, MOST_WAYS);
  save();
}
