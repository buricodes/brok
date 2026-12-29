import path from 'node:path';
import * as Config from '../../../config/config.ts';
import * as Platform from '../../../lib/platform.ts';
import { Accounts, Keys } from '../../accounts/index.ts';
import type { ApiRun, Choice, Resolved, Run } from '../types.ts';
import { CLAUDE, knownFamily } from '../claudeFamilies.ts';
import * as Found from '../found/index.ts';
import * as Ollama from '../ollama/index.ts';
import { PROVIDERS } from '../providers.ts';
import { isLeadBot } from '../repository.ts';
import { describe } from './describe.ts';
import { payer, standInFor, wishOf, type Occasion } from './whoPays.ts';

const LOCAL_CLAUDE_FOLDER = path.join(Platform.DATA, 'claude-local');

const askDirectly = (lane: string, provider: string, model: string, key = '', baseUrl?: string): ApiRun => ({
  kind: 'api',
  brain: { apiProvider: provider, apiModel: model, apiKey: key, apiBaseUrl: baseUrl },
  lane,
});

const talksDirectly = (agentId: string) => isLeadBot(agentId) || Config.mode() === 'api';

function onServer({ model }: Choice): Run {
  const { serverKey, serverUrl, apiBaseUrl } = Config.get();
  return askDirectly('api:open', 'custom', model, serverKey || '', serverUrl || apiBaseUrl);
}

const claudeOnOllama = (model: string, name: string) => ({
  CLAUDE_CONFIG_DIR: LOCAL_CLAUDE_FOLDER,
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
});

function onFound(model: string, source: string): Run {
  const run = askDirectly('api:open', 'found', model);
  return { ...run, brain: { ...run.brain, source }, isSmall: true, room: Found.roomOf(model, source) };
}

async function onThisComputer(agentId: string, { model, provider }: Choice): Promise<Run> {
  if (provider) return onFound(model, provider);
  const { running, models } = await Ollama.look();
  if (!models.some(local => local.id === model) && Found.isOnDisk(model))
    return onFound(model, Found.ON_DISK);
  if (!running)
    throw new Error(
      `${model} cannot answer. If it is in Ollama, open Ollama. Otherwise choose another model in Settings, Models.`,
    );
  const name = await Ollama.withRoom(model);
  if (talksDirectly(agentId)) return askDirectly('api:open', 'ollama', name);
  return { kind: 'claude', lane: 'local', slim: true, model: name, env: claudeOnOllama(model, name) };
}

function onOtherService({ provider, model }: Choice): Run {
  const key = Keys.read(provider!);
  if (!key)
    throw new Error(
      `The ${PROVIDERS[provider!]?.name || provider} key is missing. Add it in Settings, Accounts and keys.`,
    );
  return askDirectly('api:open', provider!, model, key);
}

function onClaude(agentId: string, choice: Choice): Run {
  const isOnKey = choice.via === 'key';
  if (isOnKey && talksDirectly(agentId))
    return askDirectly('api', 'anthropic', CLAUDE[choice.model] || choice.model, Keys.read('anthropic'));
  const account = isOnKey
    ? choice.account || Accounts.accountForKey(Keys.read('anthropic'))
    : payer(agentId, choice);
  return {
    kind: 'claude',
    lane: 'claude',
    account,
    model: knownFamily(choice.model) || 'opus',
    env: Accounts.envFor(agentId, account),
  };
}

async function makeReady(agentId: string, choice: Choice): Promise<Run> {
  if (choice.via === 'server') return onServer(choice);
  if (choice.via === 'local') return onThisComputer(agentId, choice);
  if (choice.via === 'key' && choice.provider !== 'anthropic') return onOtherService(choice);
  return onClaude(agentId, choice);
}

export async function resolve(agentId: string, { routine = false }: Occasion = {}): Promise<Resolved> {
  const wish = wishOf(agentId, routine);
  const standIn = standInFor(agentId, wish, routine);
  const choice = standIn || wish;
  const run = await makeReady(agentId, choice);
  const { via, provider, name, where } = describe(choice);
  return { via, provider, name, where, ...run, standIn: !!standIn };
}
