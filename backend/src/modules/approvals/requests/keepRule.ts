import * as Transcript from '../../../lib/transcript.ts';
import * as Rules from '../rules/index.ts';
import { resolve } from './answer.ts';
import { makeRule } from './makeRule.ts';
import { changeCard, openRequests } from './openRequests.ts';
import type { Approval, ApprovalRow, Level, Offer } from '../types.ts';

interface RuleWish {
  requestId: string;
  who?: unknown;
  what?: unknown;
  how?: unknown;
}

const ALLOW = 1;
const DENY = 2;
const keptByApps = new Map<string, NonNullable<Offer['set']>>();

export function keepRule({ requestId, who, what, how }: RuleWish) {
  const request = openRequests.get(requestId);
  if (!request) throw new Error('This request is no longer open.');
  makeRule(request, {
    isForEveryBot: !!Number(who),
    what: Number(what) || 0,
    how: String(how) as Level,
  });
  const setInApp = request.offer?.set;
  if (setInApp) keptByApps.set(requestId, setInApp);
  if (how !== 'ask') resolve(requestId, how === 'free' ? ALLOW : DENY);
}

function takeBack({ rule, requestId }: Approval) {
  if (rule?.id) {
    try {
      Rules.remove(rule.id);
    } catch {}
    return;
  }
  const setInApp = keptByApps.get(requestId);
  if (!setInApp) throw new Error('Change this one in Settings, Apps.');
  setInApp('ask');
  keptByApps.delete(requestId);
}

export function dropRule({ agentId, entryId }: { agentId: string; entryId: string }) {
  const row = Transcript.find(String(agentId), String(entryId)) as ApprovalRow | null;
  const approval = row?.body.message?.approval;
  if (!row || !approval?.rule) throw new Error('That rule is not there any more.');
  takeBack(approval);
  changeCard(agentId, row, { rule: null, ruleGone: true });
}
