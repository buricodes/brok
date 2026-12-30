import { wait } from '../lib/wait.ts';
import { looksDifferent, takeGlimpse } from './glimpse.ts';
import type { Glimpse } from './glimpse.ts';
import type { Tools } from './types.ts';

const LOOK_EVERY_MS = 120;
const ANSWERS_WITHIN_MS = 250;

interface Stillness {
  before: Glimpse | null;
  mostMs: number;
  stillForMs: number;
  noChangeAfterMs?: number;
}

async function isResponding({ ask, job }: Tools) {
  const answered = ask('focused', { pid: job.workingIn.pid }).then(() => true);
  return Promise.race([answered, wait(ANSWERS_WITHIN_MS).then(() => false)]);
}

export async function untilStill(tools: Tools, needs: Stillness) {
  const { job } = tools;
  const { mostMs, stillForMs, noChangeAfterMs = Infinity } = needs;
  const startedAt = Date.now();
  const left = () => startedAt + mostMs - Date.now();
  let { before } = needs;
  let last: Glimpse | null = null;
  let stillSince = startedAt;
  while (left() > 0 && !job.interruption()) {
    const now = await takeGlimpse(tools);
    before ??= now;
    const isStill = !!now && !!last && !looksDifferent(last, now);
    if (!isStill || !(await isResponding(tools))) stillSince = Date.now();
    last = now;
    const hasChanged = !!now && !!before && looksDifferent(before, now);
    const isChangeOver = hasChanged || Date.now() - startedAt >= noChangeAfterMs;
    if (now && isChangeOver && Date.now() - stillSince >= stillForMs) break;
    await wait(Math.max(0, Math.min(LOOK_EVERY_MS, left())));
  }
  return last;
}
