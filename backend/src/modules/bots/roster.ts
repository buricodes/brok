import { USER } from '../../lib/rpc.ts';
import { db, now, rid, save } from '../../lib/store.ts';
import type { Agent } from '../../types/data.ts';
import type { NewBot } from './types.ts';

export const describe = (bot: Agent) => ({
  id: bot.id,
  agentId: bot.id,
  name: bot.name,
  description: bot.description ?? '',
  title: bot.title ?? '',
  purpose: bot.purpose ?? '',
  avatarShape: bot.avatarShape ?? '',
  avatarColor: bot.avatarColor ?? '',
  avatarUrl: bot.avatarUrl ?? '',
  avatarVersion: String(bot.avatarVersion ?? 1),
  createdAtMs: BigInt(bot.createdAtMs ?? 0),
  updatedAtMs: BigInt(bot.updatedAtMs ?? 0),
  harness: 'temporal',
  role: bot.role ?? '',
  visibility: 1,
  viewerIsOwner: true,
  kind: bot.kind ?? 1,
  memberAgentIds: bot.memberAgentIds ?? [],
  ownerDisplayName: USER.name,
  viewerCanManage: true,
  viewerAccess: 1,
  voiceId: bot.voiceId ?? '',
  origin: bot.origin ?? '',
});

export function createBot(fields: NewBot): Agent {
  const id = fields.agentId || rid('bot_');
  const bot: Agent = {
    id,
    name: fields.name || 'Bot',
    description: fields.description,
    title: fields.title,
    purpose: fields.purpose,
    avatarShape: fields.avatarShape,
    avatarColor: fields.avatarColor,
    origin: fields.origin,
    createdAtMs: now(),
    updatedAtMs: now(),
    kind: 1,
  };
  db.agents[id] = bot;
  db.transcripts[id] ??= [];
  save();
  return bot;
}

export function ensureMainBot(): { id: string; isNew: boolean } {
  const main = db.settings.mainAgentId;
  if (main && db.agents[main]) return { id: main, isNew: false };
  const bot = createBot({ name: 'Brok', purpose: 'Your main Bot' });
  db.settings.mainAgentId = bot.id;
  save();
  return { id: bot.id, isNew: true };
}
