import type { ChatRow } from '@shared/chat.ts';
import { isAboutX } from '@/features/chat/index.ts';
import { chatStore } from '../state/chatStore.ts';
import { messageBox } from '../state/messageBox.ts';
import { openedBot } from './chat.ts';

const REPLY_LENGTH = 280;

export const wordsOfRow = ({ b }: ChatRow) =>
  String((b.kind === 'send-message' ? b.message?.content : b.content) ?? '').trim();

export function wordsIn(rowId: string) {
  const row = chatStore.row(rowId);
  return row ? wordsOfRow(row) : '';
}

export function writerOf(rowId: string) {
  const body = chatStore.row(rowId)?.b;
  const bot = openedBot();
  const author = body?.kind === 'message' && !bot?.room ? null : body?.author;
  return body?.fromAgent?.name || author?.name || bot?.name || 'Brok';
}

export const quoteMessage = (rowId: string) =>
  messageBox.addQuote(writerOf(rowId), wordsIn(rowId), REPLY_LENGTH);

export const canPost = (rowId: string) => !openedBot()?.room && isAboutX(wordsIn(rowId));
