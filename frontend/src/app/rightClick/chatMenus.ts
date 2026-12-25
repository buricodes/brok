import type { ChatRow } from '@shared/chat.ts';
import { z } from 'zod';
import { splitQuotes } from '@/features/chat/index.ts';
import type { MenuItem } from '@/components/contextMenu/ContextMenus.ts';
import { callBrok } from '@/lib/api.ts';
import { shortcutName } from '@/lib/commandKey.ts';
import { macBridge } from '@/lib/macBridge.ts';
import { clearChat, openedBot } from '../actions/chat.ts';
import { addFiles } from '../actions/files.ts';
import { quoteMessage, wordsIn } from '../actions/messages.ts';
import { makePostQuietly } from '../actions/posts.ts';
import { chatStore } from '../state/chatStore.ts';
import { findStore } from '../state/find.ts';
import { messageBox } from '../state/messageBox.ts';
import { note } from '../state/note.ts';
import { readingAloud } from '../state/readAloud.ts';
import { team } from '../state/team.ts';
import { copy, quoteTo, sendAndSay, sendToAnother, type Menu } from './entries.tsx';

const rememberedSchema = z.object({ text: z.string() });

const remember = (text: string): MenuItem => ({
  label: 'Remember this',
  icon: 'pin',
  async run() {
    const input = { agentId: chatStore.state.botId, text };
    note((await callBrok('remember', input, rememberedSchema)).text);
  },
});
const makeTask = (text: string): MenuItem => ({
  label: 'Make it a task',
  icon: 'tick',
  run: sendAndSay('task-add', { agentId: chatStore.state.botId, text }, 'Added to Tasks'),
});

function plainWords({ b }: ChatRow) {
  if (b.kind === 'send-message') return b.message?.type === 'text' ? (b.message.content ?? '') : '';
  return b.kind === 'message' ? (b.content ?? '') : '';
}

function ownMessageMenu(words: string): Menu {
  const plain = splitQuotes(words).rest || words;
  return {
    title: 'Your message',
    items: [
      { label: 'Edit and send again', icon: 'edit', run: () => messageBox.startWriting(plain) },
      copy(words),
      {
        label: 'Make it a routine',
        icon: 'clock',
        run: () => messageBox.startWriting(`Make this a routine, every morning at 9: ${plain}`),
      },
      makeTask(words),
      sendToAnother(team.state.name || 'Me', words),
    ],
  };
}

export function messageMenu(row: ChatRow): Menu | null {
  const { b, id } = row;
  const words = plainWords(row).trim();
  if (!words) return null;
  if (b.kind === 'message' && b.role === 'user' && !b.fromAgent) return ownMessageMenu(words);
  const who = b.fromAgent?.name || b.author?.name || openedBot()?.name || 'Brok';
  return {
    title: `Message from ${who}`,
    items: [
      { label: 'Reply', icon: 'reply', run: () => quoteMessage(id) },
      copy(words),
      {
        label: readingAloud.state === id ? 'Stop reading' : 'Read aloud',
        icon: 'speak',
        run: () => readingAloud.toggle(id, wordsIn(id)),
      },
      remember(words),
      sendToAnother(who, words),
      makeTask(words),
      !openedBot()?.room && {
        label: 'Make it a post for X',
        icon: 'edit',
        run: () => makePostQuietly(id, ''),
      },
    ],
  };
}

export function pickedWordsMenu(words: string): Menu {
  const { botId } = chatStore.state;
  const name = openedBot()?.name ?? 'Brok';
  return {
    title: 'The words you selected',
    items: [
      copy(words),
      { label: `Ask ${name} about it`, icon: 'spark', run: () => quoteTo(botId, 'Selected', words) },
      remember(words),
      sendToAnother(name, words),
    ],
  };
}

export const wholeChatMenu = (): Menu => ({
  title: 'This chat',
  items: [
    { label: 'Find in this chat', icon: 'search', hint: shortcutName('F'), run: findStore.open },
    !!macBridge() && { label: 'Point at something', icon: 'point', run: messageBox.pointAt },
    { label: 'Add files', icon: 'folder', run: addFiles },
    newConversation(chatStore.state.botId),
  ],
});

export const newConversation = (botId: string): MenuItem => ({
  label: 'New conversation',
  icon: 'fresh',
  risky: true,
  async run() {
    await clearChat(botId);
    note('New conversation');
  },
});
