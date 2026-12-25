import { db, now, save } from '../../../lib/store.ts';
import type { UsageRow } from '../../../types/data.ts';
import type { Routine } from '../../routines/types.ts';

const GROUP = 2;

export const usageSince = (since: number): UsageRow[] => (db.usage ?? []).filter(row => row.at > since);
export const liveRoutines = () => Object.values(db.routines).filter(routine => db.agents[routine.agentId]);
export const routineWith = (id: string): Routine | undefined => db.routines[id];
export const chatOf = (agentId: string) => db.transcripts[agentId] ?? [];
export const bots = () => Object.values(db.agents).filter(agent => agent.kind !== GROUP);
export const nameOfBot = (id: string) => db.agents[id]!.name;

export const savings = () => (db.savings ??= {});
const freshKey = (botId: string) => `fresh:${botId}`;

export const dailyChange = (routineId: string) => savings()[routineId];
export function keepDailyChange(routineId: string, was: string, set: string) {
  savings()[routineId] = { was, set, at: now() };
}
export function dropDailyChange(routineId: string) {
  delete savings()[routineId];
}

export const freshStartAt = (botId: string) => savings()[freshKey(botId)]?.at;
export function keepFreshStart(botId: string) {
  savings()[freshKey(botId)] = { at: now() };
}
export function wantFreshStart(botId: string) {
  db.agents[botId]!.wantsFresh = true;
  save();
}
export { save };
