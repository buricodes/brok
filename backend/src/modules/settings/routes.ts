import * as Models from '../models/index.ts';
import * as BotComputer from '../computers/index.ts';
import * as Config from '../../config/config.ts';
import * as Media from '../media/index.ts';
import * as Updates from '../updates/index.ts';
import * as Usage from '../usage/index.ts';
import { db } from '../../lib/store.ts';
import { everyBot } from '../bots/index.ts';
import type { Config as Settings } from '../../types/config.ts';

interface ModelsAsked {
  provider: string;
  key?: string;
  baseUrl?: string;
}
type SettingsAsked = Settings & { macRules?: unknown };

const LONGEST_MAC_RULES = 2000;
const PERIODS = [7, 30, 90];
const USUAL_PERIOD = 30;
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

function saveSettings({ input }: { input: SettingsAsked }) {
  const given = Object.entries(input).filter(
    ([name, value]) => CAN_BE_SET.includes(name) && value !== '' && value != null,
  );
  const hasNewVoice = !!input.deepgramVoice && input.deepgramVoice !== Config.get().deepgramVoice;
  Config.set({
    ...Object.fromEntries(given),
    ...(hasNewVoice && { talkVoice: '', talkLanguage: '' }),
  });
  if (typeof input.macRules === 'string')
    Config.set({ macRules: input.macRules.trim().slice(0, LONGEST_MAC_RULES) });
  if ('boxes' in input) BotComputer.available.reset?.();
  return Config.status();
}

function spending({ query }: { query: URLSearchParams }) {
  const asked = Number(query.get('days'));
  const bots = everyBot().map((agent, order) => ({
    id: agent.id,
    name: agent.name,
    color: agent.faceColor || agent.avatarColor || '',
    shape: agent.avatarShape || '',
    order,
  }));
  return {
    days: Usage.summary(PERIODS.includes(asked) ? asked : USUAL_PERIOD),
    bots,
    main: db.settings.mainAgentId,
  };
}

async function modelsOf({ input }: { input: ModelsAsked }) {
  const { apiProvider, apiKey, apiBaseUrl } = Config.get();
  const key = input.key || (input.provider === apiProvider ? apiKey : '');
  const baseUrl = input.baseUrl || apiBaseUrl;
  return { models: await Models.listModels({ provider: input.provider, key, baseUrl }) };
}

export const open = {
  '/brok/status': async () => ({ ...Config.status(), box: await BotComputer.info() }),
  '/brok/update': () => Updates.state(),
  '/brok/media': () => Media.state(),
  '/brok/usage-data': spending,
  '/brok/providers': () => Models.PROVIDERS,
};

export const posts = {
  '/brok/config': saveSettings,
  '/brok/models': modelsOf,
  '/brok/update/check': () => Updates.check({ quiet: true }),
  '/brok/update/install': () => Updates.install(),
  '/brok/update/restart': () => Updates.restartNow(),
  '/brok/update/seen': () => Updates.seen(),
  '/brok/media/set': ({ input }: { input: Parameters<typeof Media.setPrefs>[0] }) => Media.setPrefs(input),
};
