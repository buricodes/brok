import { wait } from '../lib/wait.ts';
import { looksDifferent, takeGlimpse } from './glimpse.ts';
import type { Glimpse } from './glimpse.ts';
import type { Result, Tools } from './types.ts';

const LOOK_EVERY_MS = 120;
const STILL_FOR_MS = 450;
const ANSWERS_WITHIN_MS = 250;
const EXACT_UNDER_MS = 700;

async function isResponding({ ask, job }: Tools) {
  const answered = ask('focused', { pid: job.workingIn.pid }).then(() => true);
  return Promise.race([answered, wait(ANSWERS_WITHIN_MS).then(() => false)]);
}

export async function waitForChange(tools: Tools, mostMs: number): Result {
  const { job } = tools;
  const endsAt = Date.now() + mostMs;
  const isOver = () => Date.now() >= endsAt || !!job.interruption();
  const pause = (ms: number) => wait(Math.max(0, Math.min(ms, endsAt - Date.now())));
  if (mostMs < EXACT_UNDER_MS || !job.app) {
    await pause(mostMs);
    return { ok: true };
  }
  let before = job.lastGlimpse;
  let last: Glimpse | null = null;
  let stillSince = Date.now();
  while (!isOver()) {
    const now = await takeGlimpse(tools);
    before ??= now;
    const isStill = !!now && !!last && !looksDifferent(last, now);
    if (!isStill || !(await isResponding(tools))) stillSince = Date.now();
    last = now;
    const hasChanged = !!now && !!before && looksDifferent(before, now);
    if (hasChanged && Date.now() - stillSince >= STILL_FOR_MS) break;
    await pause(LOOK_EVERY_MS);
  }
  job.lastGlimpse = last;
  return { ok: true };
}
