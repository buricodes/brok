import { db, save } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import { Background, Control } from '../../../modules/bots/index.ts';
import * as Memory from '../../../modules/memory/index.ts';
import * as Models from '../../../modules/models/index.ts';
import * as Skills from '../../../modules/skills/index.ts';
import { callService } from '../../calls/service.ts';
import type { ForBot } from '../../calls/service.ts';

const CHANGED = 2;
const LEFT = 3;

interface BotForm {
  id: string;
  name?: unknown;
  purpose?: string;
  description?: string;
  shape?: string;
  color?: string;
  avatarDataUrl?: string;
}
interface Wanted {
  agentId?: unknown;
  id?: unknown;
}

function botWith(id: string) {
  const bot = db.agents[id];
  if (!bot) throw new Error('No such Bot');
  return bot;
}

function update(x: BotForm) {
  const bot = db.agents[x.id];
  if (bot && x.color) bot.faceColor = x.color;
  return callService('UpdateAgent', {
    id: x.id,
    name: x.name,
    title: x.purpose,
    description: x.description,
    avatarShape: x.shape,
    partialUpdate: true,
    ...(x.avatarDataUrl ? { avatarChange: { case: 'avatarDataUrl', value: x.avatarDataUrl } } : {}),
  });
}
function remove({ id }: { id: string }) {
  const answer = callService('DeleteAgent', { id });
  Transcript.emitRoster(id, LEFT);
  return answer;
}
function hide({ id, hidden }: { id: string; hidden?: unknown }) {
  const bot = botWith(id);
  if (id === db.settings.mainAgentId) throw new Error('Brok stays in the list so you can always reach it');
  bot.hidden = !!hidden;
  save();
  Transcript.emitRoster(id, CHANGED);
}
function pause({ id, paused }: { id: string; paused?: unknown }) {
  botWith(id);
  if (id === db.settings.mainAgentId) throw new Error('Brok stays on so you can talk to it');
  if (!paused && Control.pausedAll()) throw new Error('Every Bot is paused. Resume them in Settings, Bots.');
  const text = paused ? Control.pause(id) : Control.resume(id);
  Transcript.emitRoster(id, CHANGED);
  return { text };
}
async function model({ agentId, model }: ForBot & { model?: string }) {
  const { id } = botWith(agentId);
  if (model) await Models.choose(id, { ...Models.quick(id), model });
  return {
    brain: Models.describe(Models.choiceOf(id)),
    names: Models.NAMES,
    quick: Models.quickModel(id),
    main: id === db.settings.mainAgentId,
  };
}

export const BOTS = {
  'bot-create': (x: BotForm) =>
    callService('CreateAgent', {
      name: String(x.name || 'Bot').slice(0, 40),
      purpose: x.purpose || '',
      title: x.purpose || '',
      description: x.description || '',
      avatarShape: x.shape || 'pebble',
      avatarColor: x.color || 'blue',
      kickstartRequested: true,
    }),
  'bot-update': update,
  'bot-delete': remove,
  'bot-hide': hide,
  'bot-pause': pause,
  'room-create': (x: { name?: string; members?: string[] }) =>
    callService('CreateRoom', { name: x.name || 'Room', memberAgentIds: x.members || [] }),
  'set-main': ({ agentId }: ForBot) => callService('SetMainAgent', { agentId }),
  model,
  background: (x: Wanted) => ({ items: Background.list(String(x.agentId || '')) }),
  'background-add': (x: Wanted & { text?: string; path?: string; name?: string }) => ({
    items: Background.add(String(x.agentId || ''), { text: x.text, path: x.path, name: x.name }),
  }),
  'background-remove': (x: Wanted) => ({
    items: Background.remove(String(x.agentId || ''), String(x.id || '')),
  }),
  skills: ({ agentId }: ForBot) => callService('ListAgentSkills', { agentId }),
  'skill-files': (x: Wanted) => ({ skills: Skills.overview(String(x.agentId || '')) }),
  'skill-rollback': (x: Wanted) => Skills.rollback(String(x.agentId || ''), String(x.id || '')),
  memories: () => callService('ListUserBotMemories', {}),
  remember: (x: Wanted & { text?: unknown }) => ({
    text: Memory.propose(String(x.agentId || ''), String(x.text || '').slice(0, 600), true),
  }),
};
