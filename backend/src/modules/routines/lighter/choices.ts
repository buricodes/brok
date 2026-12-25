import { now } from '../../../lib/store.ts';
import { routineWith } from '../repository.ts';
import type { Routine } from '../types.ts';
import { hasScript, setLighter } from './repository.ts';

export const isOn = (routine: Routine) => routine.lighter?.status === 'on' && hasScript(routine);

export function use(id: string) {
  const routine = routineWith(id);
  if (!routine?.lighter || !hasScript(routine)) throw new Error('There is no script to use yet.');
  setLighter(routine, { status: 'on', since: now() });
}
export function undo(id: string) {
  const routine = routineWith(id);
  if (routine?.lighter) setLighter(routine, { status: 'ready' });
}
export function leave(id: string) {
  const routine = routineWith(id);
  if (routine?.lighter) setLighter(routine, { status: 'left' });
}
