import type { ComposerTools, PickedTools } from '@/features/composer/index.ts';
import { macBridge } from '@/lib/macBridge.ts';
import { chatStore } from '../state/chatStore.ts';
import { drafts } from '../state/drafts.ts';
import { menuStore } from '../state/menu.ts';
import { messageBox } from '../state/messageBox.ts';
import { note } from '../state/note.ts';
import { isChatOpen } from '../state/place.ts';
import { team } from '../state/team.ts';
import { ask, openedBot, saveDraft } from './chat.ts';
import { changeFilms } from './films.ts';
import { toggleAddMenu, toggleModelMenu } from './menus.tsx';
import { canPost, writerOf } from './messages.ts';
import { makePostQuietly } from './posts.ts';
import { takeBotFile } from './sharing.ts';

export const composerTools: ComposerTools = {
  onReady: messageBox.ready,
  onLeave: messageBox.leave,
  shelf: messageBox.shelf,
  onNote: note,
  onAdd: toggleAddMenu,
  onModel: toggleModelMenu,
  onFilmHow: () => void changeFilms(),
  closeMenu: menuStore.close,
  saveDraft,
  onDraft: saveDraft,
  keepDraftFor: (botId, words) => drafts.addBefore(botId, words),
  openedBot: () => chatStore.state.botId,
  isChatOpen,
  isWorking: () => team.isWorking(chatStore.state.botId),
  takeBotFile,
  pathOf: file => macBridge()?.pathOf(file) ?? '',
};

export const pickedTools: PickedTools = {
  isChatOpen,
  ownName: () => team.state.name || 'Me',
  botName: () => openedBot()?.name ?? 'Brok',
  writerOf,
  canPost,
  onPost: (rowId, words) => void makePostQuietly(rowId, words),
  onQuote: (who, words) => messageBox.addQuote(who, words),
  onExplain() {
    if (!messageBox.words().trim()) void ask('Explain this to me');
  },
  onNote: note,
};
