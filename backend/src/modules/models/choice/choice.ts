import * as Config from '../../../config/config.ts';
import { Accounts, Keys } from '../../accounts/index.ts';
import type { Agent } from '../../../types/data.ts';
import type { Choice, QuickChoice } from '../types.ts';
import { knownFamily } from '../claudeFamilies.ts';
import { findBot, isLeadBot } from '../repository.ts';

function mainChoice(agent: Agent | null | undefined): Choice {
  if (agent?.brain) return agent.brain;
  const family = knownFamily(agent?.model);
  if (!Config.apiReady()) return { via: 'plan', model: family || 'sonnet' };
  const { apiProvider: provider, apiModel } = Config.get();
  const model = apiModel!;
  if (provider === 'anthropic') return { via: 'key', provider, model: family || model };
  if (provider === 'ollama') return { via: 'local', model };
  return { via: provider === 'custom' ? 'server' : 'key', provider, model };
}

function workerChoice(agent: Agent): Choice {
  if (agent.brain) return agent.brain;
  if (Config.mode() === 'api') return mainChoice(null);
  const model = knownFamily(agent.model) || knownFamily(Config.get().botModel) || 'opus';
  const account = Accounts.accountFor(agent.id);
  if (Accounts.isKey(account)) return { via: 'key', provider: 'anthropic', model, account };
  return { via: 'plan', model, account };
}

export const choiceOf = (agentId: string) =>
  isLeadBot(agentId) ? mainChoice(findBot(agentId)) : workerChoice(findBot(agentId)!);

const isClaude = (choice: Choice) => choice.via === 'plan' || choice.provider === 'anthropic';

export function quick(agentId: string): QuickChoice | null {
  const choice = choiceOf(agentId);
  if (isClaude(choice)) return choice;
  if (!isLeadBot(agentId)) return { via: 'plan' };
  return Keys.read('anthropic') ? { via: 'key', provider: 'anthropic' } : null;
}

export function quickModel(agentId: string) {
  const choice = choiceOf(agentId);
  return isClaude(choice) ? choice.model : '';
}
