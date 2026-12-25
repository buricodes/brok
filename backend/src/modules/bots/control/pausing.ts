import { now } from '../../../lib/store.ts';
import { botOf, control, everyId, saveBots } from '../repository.ts';

let stopWork: (agentId: string) => void = () => {};
export const wire = (stop: (agentId: string) => void) => {
  stopWork = stop;
};

export const nameOf = (id: string) => botOf(id)?.name || 'Bot';
export const isPaused = (id: string) => control().pausedAll || !!control().paused[id];
export const pausedAll = () => control().pausedAll;
export const pausedIds = () => Object.keys(control().paused).filter(botOf);

export function pause(id?: string) {
  if (id) {
    if (!botOf(id)) throw new Error('No such Bot');
    control().paused[id] = now();
  } else control().pausedAll = true;
  saveBots();
  for (const paused of id ? [id] : everyId()) stopWork(paused);
  return id ? `Paused ${nameOf(id)}.` : 'Paused every Bot.';
}

export function resume(id?: string) {
  const state = control();
  if (id) delete state.paused[id];
  else {
    state.pausedAll = false;
    state.paused = {};
  }
  saveBots();
  return id ? `${nameOf(id)} is back on.` : 'Every Bot is back on.';
}

export function wakeOnly(id: string) {
  const state = control();
  if (state.pausedAll) {
    for (const other of everyId()) if (other !== id) state.paused[other] ??= now();
    state.pausedAll = false;
  }
  return resume(id);
}
