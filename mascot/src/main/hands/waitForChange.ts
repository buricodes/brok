import { wait } from '../lib/wait.ts';
import type { Result, Tools } from './types.ts';
import { untilStill } from './untilStill.ts';

const STILL_FOR_MS = 450;
const EXACT_UNDER_MS = 700;

export async function waitForChange(tools: Tools, mostMs: number): Result {
  const { job } = tools;
  if (mostMs < EXACT_UNDER_MS || !job.app) await wait(mostMs);
  else
    job.lastGlimpse = await untilStill(tools, { before: job.lastGlimpse, mostMs, stillForMs: STILL_FOR_MS });
  return { ok: true };
}
