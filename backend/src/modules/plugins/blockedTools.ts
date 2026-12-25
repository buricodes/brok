import { isBot, readBlockedTools, writeBlockedTools } from './repository.ts';

export const blockedTools = readBlockedTools;

export function setBlocked(agentId: string, tools: unknown) {
  if (!isBot(agentId)) throw new Error('No such Bot');
  const given: string[] = Array.isArray(tools) ? tools : String(tools || '').split(/[\s,]+/);
  const names = [...new Set(given.map(name => String(name ?? '').trim()).filter(Boolean))];
  writeBlockedTools(agentId, names);
  return names;
}
