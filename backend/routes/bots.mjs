import * as Accounts from '../accounts.mjs';
import * as BotComputer from '../box.mjs';
import * as Config from '../config.mjs';
import * as Control from '../control.mjs';
import * as Engine from '../engine.mjs';
import * as Handoff from '../handoff.mjs';
import * as Handover from '../handover.mjs';
import * as Plugins from '../plugins.mjs';
import { log } from '../rpc.mjs';
import { db, save } from '../store.mjs';
import { OK, Refusal } from './reply.mjs';

const MOST_COMPUTERS = 6;
const REACH_RULES_MAX = 1200;
const ROOM = 2;
const FILM_CHOICES = ['auto', 'ask', 'never'];

export const everyBot = () => Object.values(db.agents).filter(agent => agent.kind !== ROOM);

function requireOneOf(value, allowed, message) {
  if (value && !allowed.includes(value)) throw new Refusal(message);
}

const settingsOf = agent => ({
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
  posting: agent.xPosting === undefined ? null : agent.xPosting ? 'on' : 'off',
  reach: agent.reachRules || '',
  again: agent.askAgain || 'once',
  films: agent.films || 'auto',
});

function setMostComputers(value) {
  const count = Number(value) || 0;
  if (count < 0 || count > MOST_COMPUTERS) throw new Refusal('Pick 1 to 6');
  Config.set({ boxMax: count || null });
}

function setDefaultModel(model) {
  requireOneOf(model, Engine.MODELS, 'Unknown model');
  Config.set({ botModel: model || '' });
}

const CHANGES = {
  model(agent, model) {
    requireOneOf(model, Engine.MODELS, 'Unknown model');
    agent.model = model || undefined;
  },
  account: (agent, account) => Accounts.setBot(agent.id, account),
  notify(agent, notify) {
    requireOneOf(notify, ['all', 'important', 'mute'], 'Unknown setting');
    agent.notify = notify && notify !== 'all' ? notify : undefined;
  },
  access(agent, access) {
    requireOneOf(access, Engine.ACCESS, 'Unknown access');
    agent.access = access || undefined;
  },
  paused(agent, paused) {
    if (agent.id === db.settings.mainAgentId) throw new Refusal('Brok stays on so you can talk to it');
    if (paused) Control.pause(agent.id);
    else Control.resume(agent.id);
  },
  blockedTools: (agent, tools) => Plugins.setBlocked(agent.id, tools),
  again(agent, again) {
    if (['once', 'daily', 'never'].includes(again)) agent.askAgain = again === 'once' ? undefined : again;
  },
  films(agent, how) {
    requireOneOf(how || 'missing', FILM_CHOICES, 'Unknown setting');
    agent.films = how === 'auto' ? undefined : how;
  },
  reach(agent, rules) {
    if (typeof rules === 'string') agent.reachRules = rules.trim().slice(0, REACH_RULES_MAX) || undefined;
  },
  logins(agent, logins) {
    requireOneOf(logins || 'missing', ['shared', 'private'], 'Unknown setting');
    agent.privateLogins = logins === 'private' || undefined;
    if (!agent.privateLogins) BotComputer.syncLogins().catch(() => {});
  },
};

async function changeBot(input) {
  const agent = db.agents[input.id];
  if (!agent) throw new Refusal('No such bot', 404);
  requireOneOf(input.model, Engine.MODELS, 'Unknown model');
  for (const [name, change] of Object.entries(CHANGES))
    if (input[name] !== undefined) await change(agent, input[name]);
  if (input.capDay !== undefined || input.capMonth !== undefined)
    Control.setBotCap(agent.id, { day: input.capDay, month: input.capMonth });
  agent.updatedAtMs = Date.now();
  save();
}

export async function computerOf({ path, query, req }) {
  log(new Date().toISOString(), 'BOX', req.url);
  const id = query.get('id') || '';
  const status = id ? await BotComputer.status(id, path.endsWith('/ensureForeverBox')) : null;
  if (!status) return null;
  const handoff = Handoff.current(id);
  return { agentId: id, ...status, ...(handoff ? { handoff } : {}) };
}

export const open = {
  '/brok/bots': async () => ({
    box: BotComputer.budget(),
    defaultModel: Config.get().botModel || '',
    main: db.settings.mainAgentId,
    accounts: await Accounts.choices(),
    pausedAll: Control.pausedAll(),
    caps: Control.caps(),
    bots: everyBot().map(settingsOf),
  }),
};

export const posts = {
  '/brok/bots/set': async ({ input }) => {
    if (input.boxMax !== undefined) setMostComputers(input.boxMax);
    else if (input.defaultModel !== undefined) setDefaultModel(input.defaultModel);
    else await changeBot(input);
    return OK;
  },
  '/brok/bots/pause-all': ({ input }) => ({ text: input.paused ? Control.pause() : Control.resume() }),
  '/brok/bots/caps': ({ input }) => {
    Control.setCaps(input);
    return OK;
  },
  '/brok/box-build': () => BotComputer.buildImage(),
  '/brok/fresh': ({ input }) => ({ started: Engine.startHandover(input.id) }),
  '/brok/fresh/undo': ({ input }) => {
    const agent = db.agents[input.id];
    return { ok: !!agent && !Engine.runningIds().includes(input.id) && Handover.undo(agent) };
  },
};
