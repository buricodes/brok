import type { Job } from '../types.ts';
import { isSameWords } from './hearing.ts';

export const isStillSpeaking = ({ hearing }: Job) => !!hearing && !hearing.isOver;

export async function holdBack({ hearing, abort }: Job) {
  if (!hearing) return false;
  const hasWaited = !hearing.isOver;
  await hearing.waitForWhole(abort.signal);
  if (!abort.signal.aborted && !isSameWords(hearing.said, hearing.told))
    throw new Error('the user had more to say, so this waits. Go by everything they said');
  return hasWaited;
}

export function noteEarly(job: Job) {
  const act = job.acts.at(-1);
  if (act && isStillSpeaking(job)) act.isEarly = true;
}
