import * as Transcript from '../../../lib/transcript.ts';
import { now } from '../../../lib/store.ts';
import { parseReset } from '../../usage/index.ts';
import { Keys } from '../../accounts/index.ts';
import type { Row } from '../../../types/data.ts';
import type { LimitNote, WaitingMessage } from '../types.ts';
import { findBot, keepWaiting, stopWaiting, waitingMessages } from '../repository.ts';
import { answeredSince, bodyOf, unanswered } from './unanswered.ts';

interface Engine {
  sendUserMessage: (agentId: string, text: string) => unknown;
  runningIds: () => string[];
}

const GRACE = Number(process.env.BROK_LATER_GRACE) || 45_000;
const LOOK_EVERY = Number(process.env.BROK_LATER_TICK) || 15_000;

let engine: Engine | null = null;
export const use = (given: Engine) => {
  engine = given;
};
export const isWorking = (agentId: string) => engine!.runningIds().includes(agentId);

export function resend(agentId: string, why: string) {
  const asked = unanswered(agentId);
  if (!asked) return { error: 'There is nothing to try again' };
  engine!.sendUserMessage(
    agentId,
    `[Brok system] ${why} Carry on with what they asked, without repeating steps that already finished. If a later message changes an earlier one, follow the later one. What they asked:\n\n${asked}`,
  );
  return { ok: true };
}

export function about(agentId: string, message: string, isRoutine?: boolean) {
  const resetAt = parseReset(message);
  if (!resetAt || resetAt < now() || isRoutine) return {};
  return { limit: { resetAt, key: !!Keys.read('anthropic'), later: !!waitingMessages()[agentId] } };
}

export function noted(agentId: string, row: Row | null) {
  const waiting = waitingMessages()[agentId];
  if (!waiting || !row?.entryId) return;
  keepWaiting(agentId, { at: bodyOf(row).limit?.resetAt || waiting.at, row: row.entryId });
}

export function markLimit(agentId: string, rowId: string, change: Partial<LimitNote>) {
  const row = Transcript.find(agentId, rowId);
  if (row?.body.limit) Transcript.update(agentId, row, { limit: { ...row.body.limit, ...change } });
}

function lookAfter(agentId: string, waiting: WaitingMessage) {
  if (!findBot(agentId) || answeredSince(agentId, waiting.row)) {
    stopWaiting(agentId);
    markLimit(agentId, waiting.row, { later: false });
    return;
  }
  if (now() < waiting.at + GRACE || isWorking(agentId)) return;
  stopWaiting(agentId);
  markLimit(agentId, waiting.row, { later: false, sentAt: now() });
  resend(
    agentId,
    'You stopped because the usage limit was reached. It is back now, and the user asked for their message to be sent again at this moment.',
  );
}

function sendWhatIsDue() {
  for (const [agentId, waiting] of Object.entries(waitingMessages())) lookAfter(agentId, waiting);
}
setInterval(sendWhatIsDue, LOOK_EVERY).unref();
