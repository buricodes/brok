import path from 'node:path';
import { db, save, now } from './store.mjs';
import * as Config from './config.mjs';
import * as Platform from './platform.mjs';
import * as Accounts from './accounts.mjs';
import * as Keys from './keys.mjs';
import * as Ollama from './ollama.mjs';
import * as Handover from './handover.mjs';
import { CLAUDE, PROVIDERS, listModels } from './apiagent.mjs';

export const NAMES = { opus: 'Opus 5.6', sonnet: 'Sonnet 5.6', haiku: 'Haiku 5.5' };
export const PLAN_OUT = ['wait', 'key', 'local'];
const LOCAL_DIR = path.join(Platform.DATA, 'claude-local');
const isMain = id => id === db.settings.mainAgentId;
const known = m => (NAMES[m] ? m : '');
const familyOf = id => Object.keys(CLAUDE).find(k => String(id).includes(k)) || '';

function mainChoice(a) {
  const c = Config.get();
  if (a?.brain) return a.brain;
  if (!Config.apiReady()) return { via: 'plan', model: known(a?.model) || 'sonnet' };
  if (c.apiProvider === 'anthropic')
    return { via: 'key', provider: 'anthropic', model: known(a?.model) || c.apiModel };
  if (c.apiProvider === 'ollama') return { via: 'local', model: c.apiModel };
  return { via: c.apiProvider === 'custom' ? 'server' : 'key', provider: c.apiProvider, model: c.apiModel };
}
function workerChoice(a) {
  if (a.brain) return a.brain;
  if (Config.mode() === 'api') return mainChoice(null);
  const model = known(a.model) || known(Config.get().botModel) || 'opus';
  const account = Accounts.accountFor(a.id);
  return Accounts.isKey(account)
    ? { via: 'key', provider: 'anthropic', model, account }
    : { via: 'plan', model, account };
}
export const choiceOf = id => (isMain(id) ? mainChoice(db.agents[id]) : workerChoice(db.agents[id]));

function standIn() {
  const how = Config.get().planOut;
  if (how === 'key' && Keys.read('anthropic'))
    return { via: 'key', provider: 'anthropic', model: known(Config.get().planOutKeyModel) || 'sonnet' };
  if (how === 'local' && Config.get().planOutModel) return { via: 'local', model: Config.get().planOutModel };
  return null;
}
const wishOf = (id, routine) => (routine && !isMain(id) && Config.get().routineBrain) || choiceOf(id);
export const covered = (id, { routine = false } = {}) => {
  const c = wishOf(id, routine);
  return c.via !== 'plan' || !Accounts.isOut(payer(id, c)) || !!standIn();
};

const label = c =>
  c.via === 'plan' || c.provider === 'anthropic'
    ? NAMES[known(c.model) || familyOf(c.model)] || c.model
    : String(c.model).split('/').pop();
const VIA = {
  plan: 'on your plan',
  key: 'on a key',
  local: Platform.MAC ? 'on this Mac' : 'on this computer',
  server: 'on your server',
};
export const describe = c => ({
  via: c.via,
  model: c.model,
  provider: c.provider || '',
  account: c.account || '',
  name: label(c),
  where: VIA[c.via],
});

const asApi = (provider, model, key = '', baseUrl) => ({
  kind: 'api',
  brain: { apiProvider: provider, apiModel: model, apiKey: key, apiBaseUrl: baseUrl },
});
async function localEnv(model) {
  const name = await Ollama.withRoom(model);
  return {
    model: name,
    env: {
      CLAUDE_CONFIG_DIR: LOCAL_DIR,
      ANTHROPIC_BASE_URL: Ollama.BASE,
      ANTHROPIC_AUTH_TOKEN: 'ollama',
      ANTHROPIC_API_KEY: '',
      ANTHROPIC_DEFAULT_OPUS_MODEL: name,
      ANTHROPIC_DEFAULT_SONNET_MODEL: name,
      ANTHROPIC_DEFAULT_HAIKU_MODEL: name,
      CLAUDE_CODE_SUBAGENT_MODEL: name,
      CLAUDE_CODE_AUTO_COMPACT_WINDOW: String(Ollama.contextFor(model)),
      CLAUDE_CODE_ATTRIBUTION_HEADER: '0',
      CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1',
    },
  };
}

const payer = (id, c) => {
  const a = c.account || Accounts.accountFor(id);
  return c.via === 'plan' && Accounts.isKey(a) ? Accounts.planAccount() : a;
};

async function ready(id, c) {
  if (c.via === 'server')
    return {
      ...asApi(
        'custom',
        c.model,
        Config.get().serverKey || '',
        Config.get().serverUrl || Config.get().apiBaseUrl,
      ),
      lane: 'api:open',
    };
  if (c.via === 'local') {
    if (!(await Ollama.look()).running)
      throw new Error(
        'Ollama is not running, so this model cannot answer. Open Ollama, or choose another model in Settings, Models.',
      );
    if (isMain(id) || Config.mode() === 'api')
      return { ...asApi('ollama', await Ollama.withRoom(c.model)), lane: 'api:open' };
    return { kind: 'claude', lane: 'local', slim: true, ...(await localEnv(c.model)) };
  }
  if (c.via === 'key' && c.provider !== 'anthropic') {
    const key = Keys.read(c.provider);
    if (!key)
      throw new Error(
        `The ${PROVIDERS[c.provider]?.name || c.provider} key is missing. Add it in Settings, Accounts and keys.`,
      );
    return { ...asApi(c.provider, c.model, key), lane: 'api:open' };
  }
  if (c.via === 'key' && (isMain(id) || Config.mode() === 'api'))
    return { ...asApi('anthropic', CLAUDE[c.model] || c.model, Keys.read('anthropic')), lane: 'api' };
  const account =
    c.via === 'key' ? c.account || Accounts.accountForKey(Keys.read('anthropic')) : payer(id, c);
  return {
    kind: 'claude',
    lane: 'claude',
    account,
    model: known(c.model) || 'opus',
    env: Accounts.envFor(id, account),
  };
}

const once = new Map();
export function useKeyOnce(id) {
  if (!Keys.read('anthropic')) throw new Error('Add an Anthropic key first, in Settings, Accounts and keys.');
  once.set(id, now());
}
function onceOf(id) {
  const at = once.get(id);
  once.delete(id);
  return at && now() - at < 15 * 60_000 && Keys.read('anthropic')
    ? { via: 'key', provider: 'anthropic', model: known(choiceOf(id).model) || 'sonnet' }
    : null;
}

export async function resolve(id, { routine = false } = {}) {
  const wish = wishOf(id, routine);
  const out =
    (!routine && once.has(id) && onceOf(id)) ||
    (wish.via === 'plan' && Accounts.isOut(payer(id, wish)) ? standIn() : null);
  const c = out || wish;
  const run = await ready(id, c);
  const { model, account, ...about } = describe(c);
  return { ...about, ...run, standIn: !!out };
}

function clean(c) {
  if (!c) return null;
  const model = String(c.model || '')
    .trim()
    .slice(0, 120);
  if (!['plan', 'key', 'local', 'server'].includes(c.via) || !model) throw new Error('Unknown model');
  if (c.via === 'plan' && !known(model)) throw new Error('Unknown model');
  if (c.via === 'key' && !Keys.read(c.provider)) throw new Error('Add a key for that service first.');
  if (c.via === 'server' && !Config.get().serverUrl) throw new Error('Connect the model server first.');
  return {
    via: c.via,
    model,
    ...(c.via === 'key' ? { provider: c.provider } : {}),
    ...(c.account ? { account: c.account } : {}),
  };
}

export function quick(id) {
  const c = choiceOf(id);
  if (c.via === 'plan' || c.provider === 'anthropic') return c;
  return isMain(id) && Keys.read('anthropic')
    ? { via: 'key', provider: 'anthropic' }
    : isMain(id)
      ? null
      : { via: 'plan' };
}

export const quickModel = id => {
  const c = choiceOf(id);
  return c.via === 'plan' || c.provider === 'anthropic' ? c.model : '';
};

export async function choose(id, wish) {
  const a = db.agents[id];
  if (!a) throw new Error('No such Bot');
  const c = clean(wish);
  if (c?.via === 'local' && !(await Ollama.look(true)).models.find(m => m.id === c.model)?.tools)
    throw new Error('That model is not on this computer, or it cannot use tools.');
  delete a.brain;
  if (isMain(id)) {
    if (c.via === 'key' && c.provider === 'anthropic' && Config.get().apiProvider === 'anthropic')
      a.model = familyOf(c.model) || c.model;
    else {
      a.brain = c;
      if (known(c.model)) a.model = c.model;
    }
  } else if (c.via === 'plan' || (c.via === 'key' && c.provider === 'anthropic')) {
    const account =
      c.account ||
      (c.via === 'key'
        ? Accounts.accountForKey(Keys.read('anthropic'))
        : Accounts.isKey(Accounts.accountFor(id))
          ? Accounts.planAccount()
          : Accounts.accountFor(id));
    await Accounts.setBot(id, account);
    a.model = c.model;
  } else a.brain = c;
  a.updatedAtMs = now();
  save();
  return describe(choiceOf(id));
}

export const setRoutines = wish => {
  const c = clean(wish);
  Config.set({ routineBrain: c });
  return c && describe(c);
};

export function setPlanOut({ how, model }) {
  if (!PLAN_OUT.includes(how)) throw new Error('Unknown setting');
  if (how === 'key' && !Keys.read('anthropic')) throw new Error('Add an Anthropic key first.');
  const local = Ollama.last().models.filter(m => m.tools);
  const pick = model || Config.get().planOutModel || local[0]?.id;
  if (how === 'local' && !local.some(m => m.id === pick)) throw new Error('Download an open model first.');
  Config.set({ planOut: how, ...(how === 'local' ? { planOutModel: pick } : {}) });
  return { how, model: how === 'local' ? pick : '' };
}

export async function connectServer(address, key) {
  const url = String(address || '')
    .trim()
    .replace(/\/+$/, '');
  if (!url) {
    Config.set({ serverUrl: '', serverModels: [], serverKey: '' });
    return { url: '', models: [] };
  }
  if (!/^https?:\/\/[\w.:[\]-]+(\/.*)?$/.test(url))
    throw new Error('Enter the address with http:// at the start.');
  let models;
  const pass = key || (url === Config.get().serverUrl ? Config.get().serverKey : '') || '';
  try {
    models = await listModels({ provider: 'custom', baseUrl: url, key: pass });
  } catch (e) {
    throw new Error(
      /\b40[13]\b/.test(e.message)
        ? 'That server wants a key. Paste it in the second box.'
        : 'Nothing answered at that address. Check that the server is running, and that the address ends in /v1.',
    );
  }
  Config.set({ serverUrl: url, serverModels: models.slice(0, 60), serverKey: pass });
  return { url, models };
}

export async function state() {
  const c = Config.get();
  const [ollama, plan] = await Promise.all([Ollama.state(), Promise.resolve(Accounts.menuStatus())]);
  const bots = Object.values(db.agents).filter(a => a.kind !== 2);
  return {
    ollama,
    plan,
    claude: !!Config.claudeBin(),
    mode: Config.mode(),
    bots: bots.map(a => ({
      id: a.id,
      name: a.name,
      purpose: a.purpose || '',
      color: a.faceColor || a.avatarColor || '',
      shape: a.avatarShape || '',
      main: isMain(a.id),
      brain: describe(choiceOf(a.id)),
    })),
    defaultModel: known(c.botModel) || 'opus',
    routines: c.routineBrain ? describe(c.routineBrain) : null,
    planOut: { how: c.planOut || 'wait', model: c.planOutModel || '' },
    server: { url: c.serverUrl || '', models: c.serverModels || [] },
    keys: Keys.SERVICES.filter(s => s.does.includes('thinking') && Keys.read(s.id)).map(s => ({
      id: s.id,
      name: s.name,
    })),
    names: NAMES,
  };
}

export function catchUp(agent, lane, text) {
  const before = agent.lane ?? (isMain(agent.id) ? 'api' : agent.sessionId ? 'claude' : lane);
  agent.lane = lane;
  if (before === lane) return text;
  const since = agent.laneSeen?.[lane] || 0;
  const rows = Handover.recentMessages(agent.id);
  while (rows.length && rows.at(-1).from === 'User') rows.pop();
  const missed = rows.filter(m => m.at > since);
  if (!missed.length) return text;
  return (
    '[Brok system] You have moved to another model and you are still the same Bot. These are the latest messages of your chat with the user, for context only. They are already dealt with, so do not answer them again:\n' +
    missed.map(m => `${m.from} (${new Date(m.at).toLocaleString()}): ${m.text}`).join('\n\n') +
    '\n\n[Brok system] The new message starts here:\n' +
    text
  );
}
export const markLane = (agent, lane) => {
  (agent.laneSeen ??= {})[lane] = now();
};
