import { db } from '../../lib/store.ts';
import type { ToolSpec } from '../models/types.ts';

const FOR_EVERY_BOT = new Set(['read_link', 'message_bot']);
const FOR_THE_MAIN_BOT = new Set(['look_here', 'use_mac', 'look_into']);
const LOADED_FROM_THE_START = { 'anthropic/alwaysLoad': true };

export function keepAtHand(agentId: string, tools: ToolSpec[]) {
  const isMain = agentId === db.settings.mainAgentId;
  const isAtHand = (name: string) => FOR_EVERY_BOT.has(name) || (isMain && FOR_THE_MAIN_BOT.has(name));
  return tools.map(tool => (isAtHand(tool.name) ? { ...tool, _meta: LOADED_FROM_THE_START } : tool));
}
