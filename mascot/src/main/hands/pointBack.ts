import { screen } from 'electron';
import { wait } from '../lib/wait.ts';
import type { Result, Tools } from './types.ts';

const NOTICED_AFTER_MS = 40;
const SAME_SPOT = 1;

async function drawsItsOwnFields({ ask, job }: Tools) {
  return (await ask('focused', { pid: job.workingIn.pid, mine: true })).role === 'Window';
}

async function pointAtLastClick({ ask, job }: Tools) {
  const spot = job.lastClick;
  if (!spot || (await ask('at', spot)).pid !== job.workingIn.pid) return;
  job.notePointed(spot);
  const mouse = screen.getCursorScreenPoint();
  if (Math.hypot(mouse.x - spot.x, mouse.y - spot.y) < SAME_SPOT) return;
  await ask('hover', spot);
  await wait(NOTICED_AFTER_MS);
}

export const goesByMouse = async (tools: Tools) => !!tools.job.lastClick && (await drawsItsOwnFields(tools));

export async function keysInFront(tools: Tools, work: () => Result, byMouse?: boolean): Result {
  const { job } = tools;
  const needsMouse = byMouse ?? (await goesByMouse(tools));
  const pointThenWork = async () => {
    const problem = await job.ready();
    if (problem) return problem;
    if (needsMouse) await pointAtLastClick(tools);
    return job.check() || work();
  };
  return job.inFront(pointThenWork, { usesMouse: needsMouse, stays: true });
}
