import { db, now, rid } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import type { MessageCardRequest, XMessage } from '../../../../../shared/xMessage.ts';
import type { Row } from '../../../types/data.ts';
import { Attention } from '../../approvals/index.ts';

const TYPE = 'x-message';
const MISSING = 'That message is not in this chat any more.';

const messageIn = (row: Row | null | undefined) =>
  row?.body.message?.type === TYPE ? (row.body.message.dm as XMessage) : null;

export function findMessage(agentId: string, id: string) {
  const row = Transcript.find(agentId, id);
  const message = messageIn(row);
  if (!row || !message) throw new Error(MISSING);
  return { row, message };
}

export function changeMessage(agentId: string, id: string, news: Partial<XMessage>) {
  const { row, message } = findMessage(agentId, id);
  Transcript.update(agentId, row, { message: { type: TYPE, dm: { ...message, ...news } } });
}

export function openMessage({ agentId, id, rev, text }: MessageCardRequest) {
  const { message } = findMessage(agentId, id);
  if (message.status !== 'edit') throw new Error('This message can no longer be changed.');
  const isCurrent = rev === message.rev;
  const words = isCurrent && text !== undefined ? text : message.text;
  const isOwnWriting = words !== message.text;
  return {
    isCurrent,
    message: {
      ...message,
      text: words,
      ...(isOwnWriting && { tone: undefined, original: undefined }),
    },
  };
}

export function latestMessage(request: MessageCardRequest) {
  const { isCurrent, message } = openMessage(request);
  if (!isCurrent) throw new Error('The message changed in the meantime. Look it over, then press again.');
  return message;
}

export function addMessage(
  agentId: string,
  words: Pick<XMessage, 'handle' | 'name' | 'picture' | 'theirs' | 'text'>,
) {
  const id = rid('xm_');
  const dm: XMessage = { id, ...words, status: 'edit', rev: 0 };
  Transcript.append(agentId, { id, kind: 'send-message', message: { type: TYPE, dm } });
  Attention.needs(agentId);
}

export const openFor = (agentId: string, wanted: string) =>
  (db.transcripts[agentId] ?? []).map(messageIn).findLast(message => {
    return message?.status === 'edit' && message.handle.toLowerCase() === wanted.toLowerCase();
  });

export function sentToday(agentId: string) {
  const isToday = (message: XMessage | null) => (message?.sentAt ?? 0) > now() - 86_400_000;
  return (db.transcripts[agentId] ?? []).filter(row => isToday(messageIn(row))).length;
}

function afterRestart({ status, isPressed }: XMessage): Partial<XMessage> | null {
  if (status !== 'wait' && status !== 'sending') return null;
  if (isPressed)
    return { status: 'unsure', fault: { why: 'unsure', text: 'Brok was closed while it was going out.' } };
  const text = 'Brok was closed before it went out, so it was not sent.';
  return { status: 'edit', fault: { why: 'late', text } };
}

export function restoreMessages() {
  for (const [agentId, rows] of Object.entries(db.transcripts ?? {}))
    for (const message of rows.map(messageIn)) {
      const news = message && afterRestart(message);
      if (news) changeMessage(agentId, message.id, news);
    }
}
