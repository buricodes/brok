import { botOf } from '../repository.ts';
import * as Rules from '../rules/index.ts';
import { changeCard } from './openRequests.ts';
import type { KeptRule, Level, RuleMatch } from '../types.ts';
import type { OpenRequest } from './openRequests.ts';

interface RuleChoice {
  isForEveryBot: boolean;
  what: number;
  how: Level;
}

export function makeRule({ agentId, row, offer }: OpenRequest, { isForEveryBot, what, how }: RuleChoice) {
  const chosen = offer?.what[what];
  if (!chosen || !offer.how.includes(how) || (chosen.only && chosen.only !== how))
    throw new Error('That rule does not fit this request.');
  const name = botOf(agentId)?.name || 'This Bot';
  const every = isForEveryBot && !offer.set;
  const does = chosen.text;
  let id = '';
  if (offer.set) offer.set(how);
  else {
    const bots = every ? [] : [agentId];
    id = Rules.add({ bots, does, level: how, m: { ...chosen.m } as RuleMatch }).id;
  }
  const rule: KeptRule = { id, who: every ? 'Every Bot' : name, does, how };
  changeCard(agentId, row, { rule });
}
