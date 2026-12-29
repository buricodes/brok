import * as Config from '../../../config/config.ts';
import { Accounts, Keys } from '../../accounts/index.ts';
import type { Agent } from '../../../types/data.ts';
import type { Choice, ModelWish } from '../types.ts';
import { familyOf, knownFamily } from '../claudeFamilies.ts';
import * as Found from '../found/index.ts';
import * as Ollama from '../ollama/index.ts';
import { findBot, isLeadBot, saveBot } from '../repository.ts';
import { choiceOf } from './choice.ts';
import { describe } from './describe.ts';

const PLACES = ['plan', 'key', 'local', 'server'];
const WHEN_PLAN_IS_OUT = ['wait', 'key', 'local'];
const MODEL_NAME_MAX = 400;

function checkWish(wish: ModelWish | null | undefined): Choice | null {
  if (!wish) return null;
  const { via, provider, account } = wish;
  const model = String(wish.model || '')
    .trim()
    .slice(0, MODEL_NAME_MAX);
  if (!PLACES.includes(via!) || !model) throw new Error('Unknown model');
  if (via === 'plan' && !knownFamily(model)) throw new Error('Unknown model');
  if (via === 'key' && !Keys.read(provider!)) throw new Error('Add a key for that service first.');
  if (via === 'server' && !Config.get().serverUrl) throw new Error('Connect the model server first.');
  return {
    via: via!,
    model,
    ...(via === 'key' || (via === 'local' && Found.isSource(provider)) ? { provider } : {}),
    ...(account ? { account } : {}),
  };
}

const isAnthropicKey = (choice: Choice) => choice.via === 'key' && choice.provider === 'anthropic';

function chooseForLead(agent: Agent, choice: Choice) {
  if (isAnthropicKey(choice) && Config.get().apiProvider === 'anthropic') {
    agent.model = familyOf(choice.model) || choice.model;
    return;
  }
  agent.brain = choice;
  if (knownFamily(choice.model)) agent.model = choice.model;
}

function accountThatPays(agentId: string, choice: Choice) {
  if (choice.account) return choice.account;
  if (choice.via === 'key') return Accounts.accountForKey(Keys.read('anthropic'));
  const current = Accounts.accountFor(agentId);
  return Accounts.isKey(current) ? Accounts.planAccount() : current;
}

async function chooseForWorker(agent: Agent, choice: Choice) {
  if (choice.via !== 'plan' && !isAnthropicKey(choice)) {
    agent.brain = choice;
    return;
  }
  await Accounts.setBot(agent.id, accountThatPays(agent.id, choice));
  agent.model = choice.model;
}

async function canUseTools({ model, provider }: Choice) {
  if (provider) return Found.isUsable(model, provider);
  const { models } = await Ollama.look(true);
  const inOllama = models.find(local => local.id === model);
  return inOllama ? inOllama.tools : Found.isUsable(model, Found.ON_DISK);
}

export async function choose(agentId: string, wish: ModelWish) {
  const agent = findBot(agentId);
  if (!agent) throw new Error('No such Bot');
  const choice = checkWish(wish);
  if (!choice) throw new Error('Choose a model first.');
  if (choice.via === 'local' && !(await canUseTools(choice)))
    throw new Error('That model is not on this computer, or it cannot use tools.');
  delete agent.brain;
  if (isLeadBot(agentId)) chooseForLead(agent, choice);
  else await chooseForWorker(agent, choice);
  saveBot(agent);
  return describe(choiceOf(agentId));
}

export function setRoutines(wish: ModelWish | null) {
  const choice = checkWish(wish);
  Config.set({ routineBrain: choice });
  return choice && describe(choice);
}

export function setPlanOut({ how, model }: { how: string; model?: string }) {
  if (!WHEN_PLAN_IS_OUT.includes(how)) throw new Error('Unknown setting');
  if (how === 'key' && !Keys.read('anthropic')) throw new Error('Add an Anthropic key first.');
  if (how !== 'local') {
    Config.set({ planOut: how });
    return { how, model: '' };
  }
  const usable = [
    ...Ollama.last()
      .models.filter(local => local.tools)
      .map(local => local.id),
    ...Found.usableOnDisk(),
  ];
  const picked = model || Config.get().planOutModel || usable[0];
  if (!picked || !usable.includes(picked)) throw new Error('Download an open model first.');
  Config.set({ planOut: how, planOutModel: picked });
  return { how, model: picked };
}
