import { rid } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import { sendWithMessages } from './messagesApp.ts';
import type { EditedMessage, GivenDraft, MessageDraft } from './types.ts';

const IN_FLIGHT_MS = 15_000;
const openDrafts = new Map<string, MessageDraft>();

export const senderReady = () => ({
  ready: true,
  machineId: 'local',
  machineLabel: 'This Mac',
  reason: '',
});

export function proposeIMessage(agentId: string, { to, recipientName, body }: GivenDraft) {
  const draft: MessageDraft = {
    body: String(body || ''),
    ...(to ? { to: String(to) } : {}),
    ...(recipientName ? { recipientName: String(recipientName) } : {}),
  };
  const row = Transcript.append(agentId, {
    id: rid('imsg_'),
    kind: 'send-message',
    message: { type: 'imessage-draft', draft },
    draftSendState: 'editable',
  });
  openDrafts.set(row.entryId, draft);
  return row.entryId;
}

const refused = (message: string) => ({ accepted: false, refusal: { message } });

export async function send(agentId: string, entryId: string, edited: EditedMessage = {}) {
  const draft = openDrafts.get(entryId);
  const row = Transcript.find(agentId, entryId);
  if (!row) return refused('This draft is no longer available.');
  const to = edited.to || edited.chat_id || draft?.to;
  const body = edited.body || draft?.body || '';
  if (!to) {
    Transcript.update(agentId, row, { draftSendState: 'editable', draftSendError: 'chat-not-found' });
    return refused('No recipient for this message.');
  }
  Transcript.update(agentId, row, {
    draftSendState: 'sending',
    draftSendError: undefined,
    draftSendInFlightUntilMs: Date.now() + IN_FLIGHT_MS,
  });
  try {
    await sendWithMessages(to, body);
    Transcript.update(agentId, row, { draftSendState: 'sent' });
    openDrafts.delete(entryId);
    return { accepted: true };
  } catch (error) {
    const reason = String((error as Error).message);
    Transcript.update(agentId, row, { draftSendState: 'editable', draftSendError: reason });
    return refused(reason);
  }
}

export function discard(agentId: string, entryId: string) {
  const row = Transcript.find(agentId, entryId);
  if (row) Transcript.update(agentId, row, { draftSendState: 'discarded' });
  openDrafts.delete(entryId);
  return { accepted: true };
}
