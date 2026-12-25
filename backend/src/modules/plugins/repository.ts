import * as Config from '../../config/config.ts';
import { db, save } from '../../lib/store.ts';
import type { StoredServers } from './types.ts';

export const readServers = (): StoredServers => Config.get().mcpServers || {};
export const writeServers = (servers: StoredServers) => Config.set({ mcpServers: servers });

export const isBot = (id: string) => !!db.agents[id];
export const readBlockedTools = (agentId: string): string[] => db.agents[agentId]?.blockedTools || [];
export function writeBlockedTools(agentId: string, tools: string[]) {
  db.agents[agentId]!.blockedTools = tools.length ? tools : undefined;
  save();
}
