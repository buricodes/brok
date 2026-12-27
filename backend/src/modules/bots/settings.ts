import * as Config from '../../config/config.ts';
import { Refusal } from '../../lib/reply.ts';
import type { Agent } from '../../types/data.ts';
import { Accounts } from '../accounts/index.ts';
import * as BotComputer from '../computers/index.ts';
import * as Engine from '../engine/index.ts';
import * as Posted from '../posted/index.ts';
import * as Plugins from '../plugins/index.ts';
import * as Control from './control/index.ts';
import { isLead, saveBots, botOf } from './repository.ts';

interface BotChanges {
  model?: string;
  account?: string;
  notify?: string;
  access?: string;
  paused?: boolean;
  blockedTools?: unknown;
  again?: string;
  films?: string;
  checks?: string;
  reach?: unknown;
  logins?: string;
}
export interface BotInput extends BotChanges {
  id: string;
  capDay?: unknown;
  capMonth?: unknown;
  boxMax?: unknown;
  defaultModel?: string;
}
type Changer<Value> = (agent: Agent, value: Value) => unknown;

const MOST_COMPUTERS = 6;
const REACH_RULES_MAX = 1200;
const NOTIFY = ['all', 'important', 'mute'];
const LOGINS = ['shared', 'private'];
const ASK_AGAIN = ['once', 'daily', 'never'];
const FILMS = ['auto', 'ask', 'never'];
const CHECKS = ['auto', 'never'];

function requireOneOf(value: string | undefined, allowed: string[], message: string) {
  if (value && !allowed.includes(value)) throw new Refusal(message);
}
function postingOf({ xPosting }: Agent) {
  if (xPosting === undefined) return null;
  return xPosting ? 'on' : 'off';
}

export const settingsOf = (agent: Agent) => ({
  id: agent.id,
  name: agent.name,
  purpose: agent.purpose || '',
  color: agent.faceColor || agent.avatarColor || '',
  shape: agent.avatarShape || '',
  model: agent.model || '',
  account: agent.account || '',
  access: agent.access || '',
  notify: agent.notify || 'all',
  paused: Control.pausedIds().includes(agent.id),
  cap: Control.caps().bots[agent.id] || { day: 0, month: 0 },
  spent: Control.botSpent(agent.id),
  blockedTools: agent.blockedTools || [],
  logins: agent.privateLogins ? 'private' : 'shared',
  posting: postingOf(agent),
  reach: agent.reachRules || '',
  again: agent.askAgain || 'once',
  films: agent.films || 'auto',
  checks: agent.checks || 'auto',
});

export function setMostComputers(value: unknown) {
  const count = Number(value) || 0;
  if (count < 0 || count > MOST_COMPUTERS) throw new Refusal('Pick 1 to 6');
  Config.set({ boxMax: count || null });
}
export function setDefaultModel(model?: string) {
  requireOneOf(model, Engine.MODELS, 'Unknown model');
  Config.set({ botModel: model || '' });
}

const CHANGES = {
  model(agent: Agent, model?: string) {
    requireOneOf(model, Engine.MODELS, 'Unknown model');
    agent.model = model || undefined;
  },
  account: (agent: Agent, account?: string) => Accounts.setBot(agent.id, account),
  notify(agent: Agent, notify?: string) {
    requireOneOf(notify, NOTIFY, 'Unknown setting');
    agent.notify = notify && notify !== 'all' ? notify : undefined;
  },
  access(agent: Agent, access?: string) {
    requireOneOf(access, Engine.ACCESS, 'Unknown access');
    agent.access = access || undefined;
  },
  paused(agent: Agent, paused?: boolean) {
    if (isLead(agent.id)) throw new Refusal('Brok stays on so you can talk to it');
    if (paused) Control.pause(agent.id);
    else Control.resume(agent.id);
  },
  blockedTools: (agent: Agent, tools: unknown) => Plugins.setBlocked(agent.id, tools),
  again(agent: Agent, again?: string) {
    if (ASK_AGAIN.includes(again!)) agent.askAgain = again === 'once' ? undefined : again;
  },
  films(agent: Agent, how?: string) {
    requireOneOf(how || 'missing', FILMS, 'Unknown setting');
    agent.films = how === 'auto' ? undefined : how;
  },
  checks(agent: Agent, how?: string) {
    requireOneOf(how || 'missing', CHECKS, 'Unknown setting');
    agent.checks = how === 'auto' ? undefined : how;
  },
  reach(agent: Agent, rules: unknown) {
    if (typeof rules !== 'string') return;
    const wanted = rules.trim().slice(0, REACH_RULES_MAX) || undefined;
    if (wanted && wanted !== agent.reachRules) Posted.learn(agent, 'Your rules for messages');
    agent.reachRules = wanted;
  },
  logins(agent: Agent, logins?: string) {
    requireOneOf(logins || 'missing', LOGINS, 'Unknown setting');
    agent.privateLogins = logins === 'private' || undefined;
    if (!agent.privateLogins) BotComputer.syncLogins().catch(() => {});
  },
};

export async function changeBot(input: BotInput) {
  const agent = botOf(input.id);
  if (!agent) throw new Refusal('No such bot', 404);
  requireOneOf(input.model, Engine.MODELS, 'Unknown model');
  for (const [name, change] of Object.entries(CHANGES) as [keyof BotChanges, Changer<unknown>][])
    if (input[name] !== undefined) await change(agent, input[name]);
  if (input.capDay !== undefined || input.capMonth !== undefined)
    Control.setBotCap(agent.id, { day: input.capDay, month: input.capMonth });
  agent.updatedAtMs = Date.now();
  saveBots();
}
