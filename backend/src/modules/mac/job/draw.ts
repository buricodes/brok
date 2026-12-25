import { now } from '../../../lib/store.ts';
import { askHands } from '../hands.ts';
import type { Mark, ScreenItem, Step } from '../types.ts';
import { stop } from './current.ts';
import type { Job } from './types.ts';

export const MARKS = ['box', 'underline', 'highlight', 'arrow'];
const COLORS = ['pink', 'yellow', 'green', 'blue', 'red', 'orange', 'purple'];
const LONGEST_LINE = 160;
const LONGEST_NOTE = 80;
const LINES_KEPT = 8;
const SPEAKING_START_MS = 900;
const SPEAKING_WORD_MS = 380;
const SPEAKING_MOST_MS = 9000;
const CHECK_EVERY_MS = 150;
const TEACH_MS = 130_000;

const oneLine = (text: unknown) =>
  String(text || '')
    .replace(/\s+/g, ' ')
    .trim();
const noteOf = (step: Step) => String(step.label || '').slice(0, LONGEST_NOTE);
const frameOf = (item: ScreenItem) => ({
  x: item.x - item.w / 2,
  y: item.y - item.h / 2,
  w: item.w,
  h: item.h,
});

let lastLine = 0;
export function sayLine(job: Job, text?: string, marks: { add: Mark[] } | null = null) {
  const line = oneLine(text).slice(0, LONGEST_LINE);
  if (!line) throw new Error('say needs text.');
  const saying = { id: `${job.id}:${++lastLine}`, text: line, ...(marks ? { marks } : {}) };
  job.sayings = [...(job.sayings || []), saying].slice(-LINES_KEPT);
  return `said “${line}”`;
}

async function waitWhileSpeaking(job: Job, line: string) {
  const speakingMs = SPEAKING_START_MS + line.split(' ').length * SPEAKING_WORD_MS;
  const until = now() + Math.min(SPEAKING_MOST_MS, speakingMs);
  while (now() < until && !job.stopped) await new Promise(resolve => setTimeout(resolve, CHECK_EVERY_MS));
}

export async function draw(job: Job, step: Step) {
  const item = step.at!;
  const mark: Mark = {
    kind: step.mark!,
    ...frameOf(item),
    text: noteOf(step),
    color: COLORS.includes(step.color!) ? step.color! : 'pink',
  };
  const drawn = `drew a ${step.mark} on “${item.label.slice(0, 60)}”`;
  const line = oneLine(step.say);
  if (!line) {
    await askHands('draw', { marks: [mark] });
    return drawn;
  }
  sayLine(job, line, { add: [mark] });
  await waitWhileSpeaking(job, line);
  return `${drawn} while saying “${line.slice(0, LONGEST_LINE)}”`;
}

export async function teach(job: Job, step: Step) {
  const started = now();
  const answer = await askHands('teach', { ...frameOf(step as ScreenItem), label: noteOf(step) }, TEACH_MS);
  job.startedAt += now() - started;
  if (answer.stopped) {
    stop(null, answer.stopped);
    return '';
  }
  if (answer.timeout)
    throw new Error(
      'The user did not click it within two minutes. Ask them in the report if they want to carry on.',
    );
  if (answer.elsewhere)
    throw new Error(
      `the user clicked somewhere else (${answer.elsewhere.x}, ${answer.elsewhere.y}), not on “${step.label}”. Look at the new list.`,
    );
  return `the user clicked “${step.label}” themselves`;
}
