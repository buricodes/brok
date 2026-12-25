import { now, rid } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import * as Attention from '../attention.ts';
import { allChats, rowsOf } from '../repository.ts';
import { makeRule } from './makeRule.ts';
import { changeCard, openRequests } from './openRequests.ts';
import type { ApprovalRow, ApprovalStatus } from '../types.ts';

const ALLOW = 1;
const DENY = 2;
const ALWAYS = 3;
const TIME_TO_READ_MS = 1500;
const YES =
  /^(yes|yep|yeah|yup|ok|okay|sure|yes please|allow|allow it|go ahead|do it|yes,? do it|yes,? go ahead)[.!]?$/i;
const NO = /^(no|nope|no thanks|don['’]?t|deny|don['’]?t do it|no,? don['’]?t)[.!]?$/i;

function statusOf(resolution?: number): ApprovalStatus {
  if (resolution === DENY) return 'denied';
  return resolution === ALWAYS ? 'always' : 'approved';
}

export function resolve(requestId: string, resolution?: number) {
  const request = openRequests.get(requestId);
  if (!request) return false;
  const status = statusOf(resolution);
  openRequests.delete(requestId);
  Attention.removePending(requestId);
  if (status === 'always' && request.offer?.how.includes('free'))
    makeRule(request, { isForEveryBot: false, what: 0, how: 'free' });
  changeCard(request.agentId, request.row, { status, updatedAtMs: now() });
  request.resolve(status);
  return true;
}

function requestInView(agentId: string) {
  const open = [...openRequests].filter(([, request]) => request.agentId === agentId);
  if (open.length !== 1) return null;
  const [requestId, { row }] = open[0]!;
  const last = rowsOf(agentId).findLast(({ body }) => body.kind !== 'tool-call');
  const age = now() - row.body.message.approval.createdAtMs;
  return last === row && age >= TIME_TO_READ_MS ? requestId : null;
}

export function answered(agentId: string, text: unknown) {
  const content = String(text || '').trim();
  const isYes = YES.test(content);
  if (!isYes && !NO.test(content)) return false;
  const requestId = requestInView(agentId);
  if (!requestId) return false;
  Transcript.append(agentId, {
    id: rid('m_'),
    kind: 'message',
    role: 'user',
    content,
    timestampMs: now(),
  });
  return resolve(requestId, isYes ? ALLOW : DENY);
}

export function expireFor(agentId: string) {
  for (const [requestId, request] of openRequests) {
    if (request.agentId !== agentId) continue;
    openRequests.delete(requestId);
    Attention.removePending(requestId);
    changeCard(agentId, request.row, { status: 'expired' });
    request.resolve('denied');
  }
}

export function expireLeftOpen() {
  for (const [agentId, rows] of allChats())
    for (const row of rows as ApprovalRow[]) {
      const { kind, message } = row.body;
      if (kind !== 'send-message' || message?.type !== 'auto-review-approval') continue;
      if (message.approval?.status === 'pending') changeCard(agentId, row, { status: 'expired' });
    }
}
