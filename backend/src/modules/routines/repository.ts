import { db, save } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import type { Routine } from './types.ts';

const GROUP = 2;

export { save };
export const allRoutines = () => Object.values(db.routines);
export const routineWith = (id: string) => db.routines[id];
export const forAgent = (agentId: string) => allRoutines().filter(routine => routine.agentId === agentId);
export function putRoutine(routine: Routine) {
  db.routines[routine.id] = routine;
}
export function dropRoutine(id: string) {
  delete db.routines[id];
}

export const hasBot = (id: string) => !!db.agents[id];
export const nameOfBot = (id: string, otherwise: string) => db.agents[id]?.name || otherwise;
const bots = () => Object.values(db.agents).filter(agent => agent.kind !== GROUP);
export const botNames = () => bots().map(bot => bot.name);
export const botNamed = (name?: string) => bots().find(bot => bot.name === name);
export function botWith(id: string) {
  const bot = db.agents[id];
  return bot?.kind === GROUP ? undefined : bot;
}

export const tellWindow = (agentId: string) =>
  Transcript.emitStateChanged(agentId, ['automations', 'routines', 'agentTasks']);
export function saveAndTell(agentId: string) {
  save();
  tellWindow(agentId);
}
export const addNotice = (agentId: string, text: string) =>
  void Transcript.append(agentId, { kind: 'notice', text });
