import crypto from 'node:crypto';
import { cardSchema } from '../../../../shared/foundMail.ts';
import { reactionInputSchema } from '../../../../shared/reactions.ts';
import { db, now } from '../../../lib/store.ts';
import { mascotPost } from '../../../lib/notchLink.ts';
import * as Approvals from '../../../modules/approvals/index.ts';
import * as Engine from '../../../modules/engine/index.ts';
import * as FollowUps from '../../../modules/engine/followUps.ts';
import { Later } from '../../../modules/models/index.ts';
import * as Reactions from '../../../modules/reactions/index.ts';
import * as Talks from '../../../modules/talks/index.ts';
import { callService } from '../../calls/service.ts';
import type { ForBot } from '../../calls/service.ts';
import { readInput } from '../input.ts';

const GRAB_MS = 120_000;
const POINT_MS = 60_000;
const TASKS_PAGE = 1;

interface Message extends ForBot {
  text?: unknown;
  messageId?: string;
  attachments?: { path: string; name?: string }[];
  taskId?: string;
}

async function askNotch(route: string, timeoutMs: number) {
  const answer = await mascotPost(route, {}, { timeoutMs }).catch(() => null);
  return answer ? answer.json() : { error: 'The notch app is not running.' };
}

function send({ agentId, text, messageId, attachments = [], taskId }: Message) {
  if (!attachments.length && Approvals.answered(agentId, text)) return { ok: true };
  return callService('SendUserMessage', {
    agentId,
    text: String(text || ''),
    messageId: messageId || crypto.randomUUID(),
    sentAtMs: now(),
    attachmentPaths: attachments.map(file => file.path),
    attachmentNames: attachments.map(file => file.name),
    sendPage: taskId ? TASKS_PAGE : 0,
    taskId: taskId || '',
  });
}

function retry(x: { agentId?: unknown }) {
  const id = String(x.agentId || '');
  if (!db.agents[id] || Engine.runningIds().includes(id)) return { error: 'It is already working' };
  return Later.resend(
    id,
    'Your last attempt stopped because of a technical error. The user pressed Try again.',
  );
}

function react(input: unknown) {
  const { agentId, rowId, emoji, reason } = readInput(reactionInputSchema, input);
  Reactions.react(agentId, rowId, emoji && { emoji, reason });
  return { ok: true };
}

export const CHAT = {
  'talk-forget'(input: unknown) {
    const { agentId, id } = readInput(cardSchema, input);
    Talks.forget(agentId, id);
  },
  react,
  send: (x: Message) => send({ ...x, attachments: x.attachments || [] }),
  retry,
  interrupt: ({ agentId }: ForBot) => callService('InterruptAgentRun', { agentId }),
  'stop-step': (x: { agentId?: unknown }) => Engine.stopStep(String(x.agentId || '')),
  live: (x: { agentId?: unknown }) => Engine.liveReading(String(x.agentId || '')),
  fresh: ({ agentId }: ForBot) => callService('StartFreshConversation', { agentId }),
  followups: async (x: { agentId?: unknown; rowId?: unknown }) => ({
    replies: await FollowUps.forRow(String(x.agentId || ''), String(x.rowId || '')),
  }),
  search: (x: { q?: unknown; agentId?: string }) =>
    callService('SearchTranscripts', {
      query: String(x.q || ''),
      agentId: x.agentId || '',
      limit: 40,
      target: 0,
    }),
  grab: () => askNotch('/grab', GRAB_MS),
  point: () => askNotch('/pick', POINT_MS),
};
