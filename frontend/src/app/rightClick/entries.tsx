import type { ReactNode } from 'react';
import { Face } from '@/components/Face.tsx';
import type { MaybeItem, MenuContent, MenuItem } from '@/components/contextMenu/ContextMenus.ts';
import type { Bot } from '@shared/window.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { chatStore } from '../state/chatStore.ts';
import { messageBox } from '../state/messageBox.ts';
import { note } from '../state/note.ts';
import { isChatOpen } from '../state/place.ts';
import { team } from '../state/team.ts';
import { openChat } from '../actions/chat.ts';

export type Menu = MenuContent;
const MOST_BOTS = 12;
const LONGEST_QUOTE = 1200;
const FACE_SIZE = 22;

export const send = (action: string, input: object) => callBrok(action, input, doneSchema);

export const sendAndSay = (action: string, input: object, said: string) => async () => {
  await send(action, input);
  note(said);
};

export const copy = (words: string, label = 'Copy', said = 'Copied'): MenuItem => ({
  label,
  icon: 'copy',
  async run() {
    await navigator.clipboard.writeText(words);
    note(said);
  },
});

export const deletes = (label: string, run: () => unknown): MenuItem => ({
  ...{ label, icon: 'trash', risky: true, run },
});

const faceOf = (bot: Bot): ReactNode =>
  !bot.room && !bot.avatarUrl && <Face bot={bot} mainBot={team.mainBot} size={FACE_SIZE} isStill />;

export const pickBot = (label: string, bots: Bot[], run: (bot: Bot) => unknown): MenuItem => ({
  label,
  icon: 'chat',
  sub: (): MaybeItem[] =>
    bots.slice(0, MOST_BOTS).map(bot => ({
      ...{ label: bot.name, icon: 'chat', face: faceOf(bot) || undefined },
      run: () => run(bot),
    })),
});

export async function quoteTo(botId: string, who: string, words: string) {
  if (chatStore.state.botId !== botId || !isChatOpen()) await openChat(botId);
  messageBox.addQuote(who, words, LONGEST_QUOTE);
}

export const sendToAnother = (who: string, words: string) =>
  pickBot(
    'Send to another Bot',
    team.state.agents.filter(({ id }) => id !== chatStore.state.botId),
    bot => quoteTo(bot.id, who, words),
  );
