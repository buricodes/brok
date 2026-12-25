import * as Config from '../../../config/config.ts';
import { now } from '../../../lib/store.ts';
import { Accounts, Keys } from '../../accounts/index.ts';
import type { Choice } from '../types.ts';
import { knownFamily } from '../claudeFamilies.ts';
import { isLeadBot } from '../repository.ts';
import { choiceOf } from './choice.ts';

export interface Occasion {
  routine?: boolean;
}

const KEY_ONCE_LASTS = 15 * 60_000;
const allowedOnce = new Map<string, number>();

export function payer(agentId: string, choice: Choice): string {
  const account = choice.account || Accounts.accountFor(agentId);
  const isPlanOnKey = choice.via === 'plan' && Accounts.isKey(account);
  return isPlanOnKey ? Accounts.planAccount()! : account;
}

export const wishOf = (agentId: string, isRoutine: boolean) =>
  (isRoutine && !isLeadBot(agentId) && Config.get().routineBrain) || choiceOf(agentId);

const isPlanOut = (agentId: string, choice: Choice) =>
  choice.via === 'plan' && Accounts.isOut(payer(agentId, choice));

function whenPlanIsOut(): Choice | null {
  const { planOut, planOutKeyModel, planOutModel } = Config.get();
  if (planOut === 'key' && Keys.read('anthropic'))
    return { via: 'key', provider: 'anthropic', model: knownFamily(planOutKeyModel) || 'sonnet' };
  if (planOut === 'local' && planOutModel) return { via: 'local', model: planOutModel };
  return null;
}

export function covered(agentId: string, { routine = false }: Occasion = {}) {
  return !isPlanOut(agentId, wishOf(agentId, routine)) || !!whenPlanIsOut();
}

export function useKeyOnce(agentId: string) {
  if (!Keys.read('anthropic')) throw new Error('Add an Anthropic key first, in Settings, Accounts and keys.');
  allowedOnce.set(agentId, now());
}

function takeKeyOnce(agentId: string): Choice | null {
  const allowedAt = allowedOnce.get(agentId);
  allowedOnce.delete(agentId);
  if (!allowedAt || now() - allowedAt >= KEY_ONCE_LASTS || !Keys.read('anthropic')) return null;
  return { via: 'key', provider: 'anthropic', model: knownFamily(choiceOf(agentId).model) || 'sonnet' };
}

export function standInFor(agentId: string, wish: Choice, isRoutine: boolean): Choice | null {
  const once = isRoutine ? null : takeKeyOnce(agentId);
  if (once) return once;
  return isPlanOut(agentId, wish) ? whenPlanIsOut() : null;
}
