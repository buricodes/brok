import { db } from '../../lib/store.ts';
import * as Apps from '../apps/index.ts';
import * as Approvals from '../approvals/index.ts';
import { Attention, Forms, HandOff as Handoff, Questions as Asks, Secrets } from '../approvals/index.ts';
import * as GoogleFiles from '../google/index.ts';
import * as Signins from '../logins/index.ts';
import * as Transcript from '../../lib/transcript.ts';

export function dropQuestions(agentId: string) {
  Approvals.expireFor(agentId);
  for (const kind of [Asks, Forms, Secrets, Handoff, Apps, Signins, GoogleFiles]) kind.cancel(agentId);
}
export const isWaitingForUser = (agentId: string) =>
  Attention.listPending().some(item => item.botId === agentId) || Asks.isWaiting(agentId);

export function clearWaiting(agentId: string) {
  for (const row of (db.transcripts[agentId] ?? []).slice(-60))
    if (row.body.waiting) Transcript.update(agentId, row, { waiting: false });
}
