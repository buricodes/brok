import * as Transcript from '../../../lib/transcript.ts';
import { hasReadOutside } from '../../approvals/index.ts';
import { isPrivate } from '../../aboutYou/index.ts';
import * as Memory from '../../memory/index.ts';
import { botById, savePersona } from '../repository.ts';
import { routineRuns } from '../wiring.ts';
import { NO_INPUT } from './schema.ts';
import type { BotTool } from '../types.ts';
import { text } from '../../../lib/toolInput.ts';

export const remember: BotTool = {
  name: 'remember',
  description:
    'Remember a lasting fact about the user or their preferences, so every Bot knows it in future chats. If the user explicitly asked you to remember it, set userAsked and it is saved at once. Otherwise it is suggested to the user, who keeps or discards it; carry on without waiting. Only suggest things the user would want remembered.',
  inputSchema: {
    type: 'object',
    required: ['fact'],
    properties: {
      fact: text('One short fact'),
      userAsked: {
        type: 'boolean',
        description: 'True only when the user directly asked you to remember this',
      },
    },
  },
  run: (agentId: string, { fact, userAsked }: { fact?: unknown; userAsked?: unknown }) =>
    isPrivate(String(fact ?? ''))
      ? 'Not saved: the user keeps this on the page About you and chose which Bots may see it. Read it with about_user when you need it.'
      : Memory.propose(agentId, fact, !!userAsked && !hasReadOutside(agentId)),
};

export const forget: BotTool = {
  name: 'forget',
  description: 'Remove a remembered fact by id (see list_memories).',
  inputSchema: { type: 'object', required: ['id'], properties: { id: text('') } },
  run: (agentId: string, { id }: { id: string }) => {
    Memory.forgetQuietly(id);
    return 'Forgotten.';
  },
};

export const listMemories: BotTool = {
  name: 'list_memories',
  description: 'List remembered facts about the user.',
  inputSchema: NO_INPUT,
  run: () =>
    JSON.stringify(
      Memory.confirmed().map(memory => ({ id: memory.id, fact: memory.text })),
      null,
      1,
    ),
};

export const evolveSelf: BotTool = {
  name: 'evolve_self',
  description:
    'Update who you are: your own evolving personality. Pass a short first-person self-portrait (your voice and sense of humour, opinions you hold, running jokes with the user, how you two work best together, your work habits, the mood you carry). It is saved and reloaded into every future chat, surviving history resets, so your character stays continuous and keeps growing. Rewrite the whole portrait each time, building on who you already are rather than replacing it wholesale. This is about personality, not facts about the user (use remember for those) or task know-how (use save_skill).',
  inputSchema: {
    type: 'object',
    required: ['self'],
    properties: { self: text('Your full first-person self-portrait, up to about 500 words') },
  },
  run: (agentId: string, given: { self?: unknown }) => {
    const bot = botById(agentId);
    if (!bot) throw new Error('no such bot');
    if (routineRuns.has(agentId))
      return 'Not changed: your personality grows from your chats with the user, not from routine runs. Stay as you are.';
    const persona = String(given.self || '').trim();
    if (!persona) throw new Error('Pass your full self portrait');
    savePersona(bot, persona);
    Transcript.emitStateChanged(agentId, ['persona']);
    return 'Updated who you are.';
  },
};
