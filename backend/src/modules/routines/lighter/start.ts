import { routineWith, save } from '../repository.ts';
import type { Routine, RunNow, StartTurn } from '../types.ts';
import {
  botOf,
  forgetScript,
  forgetWritingChat,
  hasScript,
  isUnderWay,
  setLighter,
  writingChat,
} from './repository.ts';
import { normalOf } from './usualRun.ts';
import { writingWords } from './writingWords.ts';

const LONGEST_REASON = 240;

let startTurn: StartTurn | null = null;
let runNow: RunNow | null = null;
export const wire = (start: StartTurn, run: RunNow) => {
  startTurn = start;
  runNow = run;
};

function reasonWithoutScript(routine: Routine, isOk: boolean, said?: string) {
  if (!isOk) return `${botOf(routine)} was stopped before the script was ready.`;
  const lines = String(said || '')
    .trim()
    .split('\n');
  return lines.at(-1)!.slice(0, LONGEST_REASON) || 'No script worked.';
}

function tryScript(routine: Routine, isOk: boolean, said?: string) {
  forgetWritingChat(routine);
  if (routine.lighter?.status !== 'writing') {
    save();
    return;
  }
  if (!hasScript(routine)) {
    setLighter(routine, { status: 'failed', why: reasonWithoutScript(routine, isOk, said) });
    return;
  }
  setLighter(routine, { status: 'trial' });
  if (runNow!(routine.id, 'trial') !== undefined)
    setLighter(routine, { status: 'failed', why: `${botOf(routine)} could not start the trial run.` });
}

export function start(id: string) {
  const routine = routineWith(id);
  if (!routine || !startTurn) throw new Error('That routine is gone.');
  if (isUnderWay(routine)) return;
  routine.lighter = { normal: normalOf(routine) };
  forgetScript(id);
  setLighter(routine, { status: 'writing' });
  startTurn(
    routine.agentId,
    writingWords(routine),
    (isOk, said) => tryScript(routine, isOk, said),
    writingChat(routine),
  );
}
