import * as ApiAgent from '../apiagent.mjs';
import * as BotComputer from '../box.mjs';
import * as Config from '../config.mjs';
import * as Media from '../media.mjs';
import * as Updates from '../updates.mjs';
import * as Usage from '../usage.mjs';
import { db } from '../store.mjs';
import { everyBot } from './bots.mjs';
import { page } from './reply.mjs';

const MAC_RULES_MAX = 2000;
const PERIODS = [7, 30, 90];
const CAN_BE_SET = [
  'agentMode',
  'maxParallel',
  'setupDone',
  'apiProvider',
  'apiBaseUrl',
  'apiModel',
  'apiKey',
  'deepgramKey',
  'deepgramVoice',
  'deepgramSpeed',
  'boxes',
  'useChrome',
  'macSpeed',
];

function saveSettings({ input }) {
  const given = Object.entries(input).filter(
    ([name, value]) => CAN_BE_SET.includes(name) && value !== '' && value != null,
  );
  Config.set(Object.fromEntries(given));
  if (typeof input.macRules === 'string')
    Config.set({ macRules: input.macRules.trim().slice(0, MAC_RULES_MAX) });
  if ('boxes' in input) BotComputer.available.reset?.();
  return Config.status();
}

function spending({ query }) {
  const asked = Number(query.get('days'));
  const bots = everyBot().map((agent, order) => ({
    id: agent.id,
    name: agent.name,
    color: agent.faceColor || agent.avatarColor || '',
    shape: agent.avatarShape || '',
    order,
  }));
  return { days: Usage.summary(PERIODS.includes(asked) ? asked : 30), bots, main: db.settings.mainAgentId };
}

async function modelsOf({ input }) {
  const { apiProvider, apiKey, apiBaseUrl } = Config.get();
  const key = input.key || (input.provider === apiProvider ? apiKey : '');
  const baseUrl = input.baseUrl || apiBaseUrl;
  return { models: await ApiAgent.listModels({ provider: input.provider, key, baseUrl }) };
}

export const open = {
  '/brok/setup': page('setup.html'),
  '/brok/status': async () => ({ ...Config.status(), box: await BotComputer.info() }),
  '/brok/update': () => Updates.state(),
  '/brok/media': () => Media.state(),
  '/brok/usage-data': spending,
  '/brok/providers': () => ApiAgent.PROVIDERS,
};

export const posts = {
  '/brok/config': saveSettings,
  '/brok/models': modelsOf,
  '/brok/update/check': () => Updates.check({ quiet: true }),
  '/brok/update/install': () => Updates.install(),
  '/brok/media/set': ({ input }) => Media.setPrefs(input),
};
