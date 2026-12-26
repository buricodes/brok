import { z } from 'zod';
import { topicsSchema } from '@shared/helpers.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { chatStore } from '../state/chatStore.ts';
import { dialogStore } from '../state/dialog.ts';
import { menuStore } from '../state/menu.ts';
import { messageBox } from '../state/messageBox.ts';
import { finderStore, shortcutsStore, takeOverStore, welcomeStore } from '../state/overlays.ts';
import { isChatOpen, placeStore } from '../state/place.ts';
import { sidePanel } from '../state/sidePanel.ts';
import { team } from '../state/team.ts';
import { openChat, openMainChat } from './chat.ts';
import { goToPlace } from './places.ts';

const startSchema = z.looseObject({ fresh: z.boolean().nullish() });
const topicListSchema = z.object({ topics: topicsSchema });

export function openFinder() {
  if (finderStore.state) return finderStore.close();
  menuStore.close();
  dialogStore.close();
  finderStore.open();
}

export function openLook() {
  menuStore.close();
  dialogStore.close();
  sidePanel.openLook();
}

export function toggleShortcuts() {
  if (shortcutsStore.state) return shortcutsStore.close();
  menuStore.close();
  shortcutsStore.open();
}

export function openTakeOver(botId = chatStore.state.botId) {
  const bot = team.find(botId);
  if (bot && !bot.room) takeOverStore.open(botId);
}

export async function endTakeOver() {
  const { botId } = takeOverStore.state;
  const handOff = team.state.handoffs[botId];
  takeOverStore.close();
  if (handOff) await callBrok('handoff-end', { agentId: botId, requestId: handOff.requestId }, doneSchema);
  if (sidePanel.openTab === 'computer' && chatStore.state.botId === botId) sidePanel.openAgain('computer');
}

export async function openComputerOf(botId: string) {
  await openChat(botId);
  openTakeOver(botId);
}

export async function openWelcome(item?: string) {
  if (welcomeStore.state) return;
  const focusBefore = document.activeElement;
  const start = await callBrok('welcome', {}, startSchema);
  const topics = start.fresh ? (await callBrok('helpers-topics', {}, topicListSchema)).topics : [];
  if (welcomeStore.state) return;
  dialogStore.close();
  menuStore.close();
  sidePanel.close();
  welcomeStore.focusBefore = focusBefore;
  welcomeStore.open({ start, topics, item });
}

export async function showDuringWelcome(page?: string) {
  if (!page) return openMainChat();
  if (placeStore.state.name !== page) await goToPlace(page).catch(() => undefined);
}

export async function goHomeFromWelcome() {
  if (!isChatOpen() || chatStore.state.botId !== team.mainBot) await openChat(team.mainBot);
  else messageBox.focus();
  const { focusBefore } = welcomeStore;
  if (focusBefore instanceof HTMLElement) focusBefore.focus();
}
