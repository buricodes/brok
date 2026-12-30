import { hideSecrets } from '../../../lib/secrets/index.ts';
import { now } from '../../../lib/store.ts';
import { fenced } from './describeScreen.ts';

const FRESH_MS = 5 * 60_000;
const LONGEST_GOAL = 300;
const LONGEST_REPORT = 500;

export interface LastJob {
  goal: string;
  report: string;
  app: string;
  endedAt: number;
}

let last: LastJob | null = null;

export function noteLastJob({ goal, report, app }: Omit<LastJob, 'endedAt'>) {
  last = {
    goal: hideSecrets(goal).slice(0, LONGEST_GOAL),
    report: hideSecrets(report).slice(0, LONGEST_REPORT),
    app,
    endedAt: now(),
  };
}

export const freshJob = () => (last && now() - last.endedAt < FRESH_MS ? last : null);

export function keepLastJobFresh() {
  if (last) last.endedAt = now();
}

export function describeLastJob() {
  const job = freshJob();
  if (!job) return '';
  const { goal, report, app } = job;
  const lines = [`Asked: ${goal}`, app && `App: ${app}`, `How it went: ${report}`].filter(Boolean);
  return `\nThe job you did for them just before this one. Words like "it", "that one" or "go back" can mean something from there:\n${fenced(lines.join('\n'))}`;
}
