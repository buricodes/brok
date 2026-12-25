import type { Page } from '@shared/pages.ts';
import { deckSchema } from '@shared/decks.ts';
import { callBrok } from '@/lib/api.ts';
import { pagesQuery } from '@/lib/usePages.ts';
import { queries } from '../queries.ts';
import { chatStore } from '../state/chatStore.ts';
import { messageBox } from '../state/messageBox.ts';
import { attempt, note, noteProblem } from '../state/note.ts';
import { isChatOpen, isPlaceName, placeStore, type OpenOptions, type PlaceName } from '../state/place.ts';
import { routinesPage } from '../state/routinesPage.ts';
import { sidePanel } from '../state/sidePanel.ts';
import { tasksPage } from '../state/tasks.ts';
import { team } from '../state/team.ts';
import { openChat, openMainChat, saveDraft } from './chat.ts';
import { openSettings } from './settings.ts';

const PAGE_IS_GONE = 'That page is not there any more';

export function showPlace(name: PlaceName, options?: OpenOptions) {
  messageBox.stopDictating();
  saveDraft();
  sidePanel.close();
  placeStore.show(name, options);
}

const readPages = () => queries.fetchQuery({ ...pagesQuery, staleTime: 0 });

async function findPage(id: string) {
  const pages = await readPages().catch(noteProblem);
  const page = pages?.list.find(each => each.id === id);
  if (!page) note(PAGE_IS_GONE);
  return page;
}

async function openDeck(page: Page) {
  const deck = await callBrok('deck', { id: page.id }, deckSchema);
  showPlace('pages', { item: page.id, deck });
}

export async function openPageLarge(id: string) {
  const page = await findPage(id);
  if (!page) return openPages();
  if (page.deck) return openDeck(page);
  showPlace('pages', { item: id });
}

function openPages() {
  showPlace('pages');
  void readPages().catch(noteProblem);
}

export async function openPageBeside(id: string) {
  const page = await findPage(id);
  if (!page) return;
  if (page.deck) return openDeck(page);
  const { botId } = chatStore.state;
  const isInItsChat = botId === page.agentId || team.find(botId)?.members.includes(page.agentId);
  if (!isChatOpen() || !isInItsChat) await openChat(page.agentId);
  sidePanel.openPage(id);
}

export async function goToPlace(name: string, options: OpenOptions = {}) {
  if (name === 'settings') return openSettings(options.view);
  if (name === 'chat') return openMainChat();
  if (!isPlaceName(name)) return;
  if (name === 'pages') return options.item ? openPageLarge(options.item) : openPages();
  if (name === 'tasks' && placeStore.is('tasks')) {
    if (options.task) tasksPage.controls()?.openTask(options.task);
    return tasksPage.refresh();
  }
  if (name === 'routines' && placeStore.is('routines') && routinesPage.showAgain(options)) return;
  showPlace(name, options);
}

export const openPlace = (name: string, options?: OpenOptions) =>
  void attempt(() => goToPlace(name, options));
