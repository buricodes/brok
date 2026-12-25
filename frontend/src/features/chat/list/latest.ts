import type { ChatRow } from '@shared/chat.ts';

export const lastStallIn = (rows: ChatRow[]) => rows.findLast(({ b }) => b.stall)?.id ?? '';

export function lastReplyIn(rows: ChatRow[]) {
  const last = rows.findLast(({ b }) => b.kind !== 'tool-call');
  if (!last) return '';
  const { kind, role, content, isStreaming, message } = last.b;
  const isReply = kind === 'message' && role !== 'user' && !isStreaming && !!content?.trim();
  return isReply || (kind === 'send-message' && message?.type === 'text') ? last.id : '';
}
