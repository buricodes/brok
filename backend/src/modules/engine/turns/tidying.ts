import { db } from '../../../lib/store.ts';
import * as Handover from '../handover.ts';
import type { Engine } from '../types.ts';
import { startHandover } from './handingOver.ts';

const QUIET_MS = Number(process.env.BROK_TIDY_MS) || 10 * 60_000;

const timers = new Map<string, NodeJS.Timeout>();

export function cancelTidying(agentId: string) {
  clearTimeout(timers.get(agentId));
  timers.delete(agentId);
}

export function tidyWhenQuiet(agentId: string, engine: Engine) {
  cancelTidying(agentId);
  const timer = setTimeout(() => {
    timers.delete(agentId);
    if (!Handover.isDue(db.agents[agentId])) return;
    if (!startHandover(agentId, engine, { isTidying: true })) tidyWhenQuiet(agentId, engine);
  }, QUIET_MS);
  timer.unref();
  timers.set(agentId, timer);
}
