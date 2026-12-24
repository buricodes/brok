import { db } from '../store.mjs';
import * as Apps from '../apps.mjs';
import * as Approvals from '../approvals.mjs';
import * as Asks from '../asks.mjs';
import * as Attention from '../attention.mjs';
import * as Forms from '../forms.mjs';
import * as GoogleFiles from '../gfiles.mjs';
import * as Handoff from '../handoff.mjs';
import * as Secrets from '../secrets.mjs';
import * as Signins from '../signins.mjs';
import * as Transcript from '../transcript.mjs';

export function dropQuestions(agentId) {
  Approvals.expireFor(agentId);
  for (const kind of [Asks, Forms, Secrets, Handoff, Apps, Signins, GoogleFiles]) kind.cancel(agentId);
}
export const isWaitingForUser = agentId =>
  Attention.listPending().some(item => item.botId === agentId) || Asks.isWaiting(agentId);

export function clearWaiting(agentId) {
  for (const row of (db.transcripts[agentId] ?? []).slice(-60))
    if (row.body.waiting) Transcript.update(agentId, row, { waiting: false });
}
