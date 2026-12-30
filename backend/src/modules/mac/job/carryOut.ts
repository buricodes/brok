import * as MacGuard from '../guard.ts';
import { askHands } from '../hands.ts';
import type { ActAnswer, LiveState, Step } from '../types.ts';
import { CHANGED, isByPicture, isSameMoment, lookNow } from './checkScreen.ts';
import { stop } from './current.ts';
import { isHarmless } from './early/harmless.ts';
import { holdBack, isStillSpeaking, noteEarly } from './early/holdBack.ts';
import { permit } from './permit.ts';
import type { Job } from './types.ts';

const ACT_MS = 120_000;
const PAUSE = { ms: 1200, maxMs: 60_000 };
const PAUSE_ANSWER_MS = 90_000;
const SAY_WAITING_AFTER_MS = 400;
const NEEDS_FRONT = new Set(['click', 'drag', 'menu']);
const SHORTCUT = /\b(cmd|command|ctrl|control|alt|option)\b/i;
const KEEPS_TYPED_LINE = new Set(['scroll', 'find', 'wait', 'point']);

const needsFront = (step: Step) =>
  NEEDS_FRONT.has(step.kind) ||
  (step.kind === 'type' && step.rich) ||
  (step.kind === 'key' && SHORTCUT.test(step.keys || ''));

async function waitForPause(job: Job, step: Step) {
  const saysWaiting = setTimeout(() => {
    job.pausing = true;
  }, SAY_WAITING_AFTER_MS);
  const answer = await askHands('quiet', { ...PAUSE, moves: isByPicture(step) }, PAUSE_ANSWER_MS).finally(
    () => {
      clearTimeout(saysWaiting);
      job.pausing = false;
    },
  );
  if (answer.stopped) stop(null, answer.stopped);
  if (answer.error) throw new Error(answer.error);
}

async function perform(job: Job, step: Step, live: LiveState, agreed: string[]): Promise<ActAnswer> {
  const answer = await askHands('act', { ...step, pid: live.app?.pid, agreed }, ACT_MS);
  if (answer.stopped) stop(null, answer.stopped);
  if (answer.cut) job.line = '';
  if (answer.error === 'secure') throw new Error('That is a password box. Leave it for the user.');
  if (answer.error) throw new Error(answer.error);
  return answer;
}

function rememberTyping(job: Job, step: Step, live: LiveState) {
  if (KEEPS_TYPED_LINE.has(step.kind)) return;
  if (step.kind !== 'type') {
    job.line = '';
    return;
  }
  job.typed = true;
  const isWholeField = step.replace || !live.focused?.tail;
  job.typedEarly = isWholeField ? step.text! : (job.typedEarly || '') + step.text!;
  if (live.app && MacGuard.isTerminal(live.app, live.focused))
    job.line = (job.line + step.text!).split('\n').at(-1)!;
}

async function performCovered(
  job: Job,
  step: Step,
  live: LiveState,
  covered: NonNullable<ActAnswer['covered']>,
) {
  if (await holdBack(job)) throw new Error(CHANGED);
  await permit(job, { ...step, kind: 'click', ...covered }, live);
  if (job.stopped) return false;
  const answer = await perform(job, step, live, [covered.label]);
  if (answer.covered) throw new Error(CHANGED);
  return true;
}

export async function carryOut(job: Job, step: Step) {
  if (needsFront(step)) {
    await holdBack(job);
    if (!job.stopped) await waitForPause(job, step);
  }
  if (job.stopped) return;
  const byPicture = isByPicture(step);
  const live = await lookNow(job, step);
  if (byPicture) Object.assign(step, { role: live.under?.role, label: live.under?.label || '' });

  const hasHeldBack = !isHarmless(job, step, live) && (await holdBack(job));
  if (job.stopped) return;
  const hasWaited = (await permit(job, step, live)) || hasHeldBack;
  if (job.stopped) return;
  if (hasWaited && step.kind !== 'open' && !isSameMoment(live, await lookNow(job, step)))
    throw new Error(CHANGED);

  noteEarly(job);
  if (isStillSpeaking(job) && !live.focused?.tail) step.replace = false;
  const answer = await perform(job, step, live, byPicture ? [step.label!] : []);
  if (answer.covered && !job.stopped) {
    const isDone = await performCovered(job, step, live, answer.covered);
    if (!isDone) return;
  }
  rememberTyping(job, step, live);
}
