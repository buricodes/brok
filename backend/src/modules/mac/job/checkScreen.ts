import { askHands } from '../hands.ts';
import type { LiveState, Step } from '../types.ts';
import type { Job } from './types.ts';

export const CHANGED = 'The screen changed before that step. Look at the new list.';
const SHOWS_ON_HOVER =
  ' If it only shows while the mouse is over its row, click that row first and press the control by its name in the same act.';
const BY_PICTURE = new Set(['click', 'drag']);

export const isByPicture = (step: Step) => BY_PICTURE.has(step.kind);

export async function lookNow(job: Job, step: Step): Promise<LiveState> {
  const byPicture = isByPicture(step);
  const spot = byPicture ? { x: step.x, y: step.y } : {};
  const live = await askHands('live', { n: step.kind === 'press' ? step.n : undefined, ...spot });
  if (!live.app) return live;
  if (live.offLimits) throw new Error('That app holds passwords and is off limits.');
  if (step.n !== undefined && live.app.pid !== job.screen.pid) throw new Error(CHANGED);
  if (byPicture && live.app.pid !== job.shot!.pid) throw new Error(CHANGED);
  if (live.target?.error) throw new Error(live.target.error + SHOWS_ON_HOVER);
  if (live.target && live.target.label !== step.label) throw new Error(CHANGED);
  if (live.under?.own) throw new Error("That is Brok's own window, which is off limits.");
  if (live.app.pid !== job.linePid) {
    job.line = '';
    job.linePid = live.app.pid;
  }
  return { ...live, line: job.line, typed: job.typed };
}

const whatMatters = (live: LiveState) =>
  JSON.stringify([
    live.app?.pid,
    live.target?.label,
    live.under?.label,
    live.focused?.role,
    live.focused?.label,
  ]);

export const isSameMoment = (before: LiveState, after: LiveState) =>
  whatMatters(before) === whatMatters(after);
