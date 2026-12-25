import { db, now, save } from '../../lib/store.ts';
import type { Agent } from '../../types/data.ts';
import type { WaitingMessage } from './types.ts';

const ROOM = 2;

export const isLeadBot = (agentId: string) => agentId === db.settings.mainAgentId;
export const findBot = (agentId: string): Agent | undefined => db.agents[agentId];
export const listBots = () => Object.values(db.agents).filter(agent => agent.kind !== ROOM);
export const rowsOf = (agentId: string) => db.transcripts[agentId] ?? [];

export function saveBot(agent: Agent) {
  agent.updatedAtMs = now();
  save();
}

export const waitingMessages = () => (db.later ??= {});

export function keepWaiting(agentId: string, message: WaitingMessage) {
  waitingMessages()[agentId] = message;
  save();
}

export function stopWaiting(agentId: string) {
  delete waitingMessages()[agentId];
  save();
}
