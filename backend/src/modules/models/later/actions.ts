import * as Transcript from '../../../lib/transcript.ts';
import { now } from '../../../lib/store.ts';
import { useKeyOnce } from '../choice/whoPays.ts';
import { findBot, keepWaiting, stopWaiting } from '../repository.ts';
import { isWorking, markLimit, resend } from './later.ts';
import { answeredSince } from './unanswered.ts';

interface LimitChoice {
  agentId?: string;
  rowId?: string;
  how?: string;
}

function sendAfterLimit(input: LimitChoice) {
  const agentId = String(input.agentId || '');
  const rowId = String(input.rowId || '');
  const limit = findBot(agentId) && Transcript.find(agentId, rowId)?.body.limit;
  if (!limit) throw new Error('That message is no longer waiting');
  if (input.how === 'cancel') {
    stopWaiting(agentId);
    markLimit(agentId, rowId, { later: false });
    return { ok: true };
  }
  if (isWorking(agentId)) throw new Error('It is already working');
  if (answeredSince(agentId, rowId)) throw new Error('That message has been answered already');
  if (input.how === 'later') {
    keepWaiting(agentId, { at: limit.resetAt, row: rowId });
    markLimit(agentId, rowId, { later: true });
    return { ok: true };
  }
  if (input.how !== 'key') throw new Error('Unknown choice');
  useKeyOnce(agentId);
  stopWaiting(agentId);
  markLimit(agentId, rowId, { later: false, sentAt: now(), byKey: true });
  return resend(
    agentId,
    'You stopped because the usage limit was reached. The user chose to go on with their own key.',
  );
}

export const OPS = { 'limit-send': sendAfterLimit };
