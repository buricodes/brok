import { botModelSchema, type Bot } from '@shared/window.ts';
import { INTERVIEW, INTERVIEW_WORDS, isAtChatEnd } from '@/features/chat/index.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { chatStore, loadRows } from '../state/chatStore.ts';
import { dialogStore } from '../state/dialog.ts';
import { drafts } from '../state/drafts.ts';
import { messageBox } from '../state/messageBox.ts';
import { attempt, note, noteProblem } from '../state/note.ts';
import { isChatOpen, placeStore } from '../state/place.ts';
import { readingAloud } from '../state/readAloud.ts';
import { sidePanel } from '../state/sidePanel.ts';
import { team } from '../state/team.ts';
import { unseen } from '../state/unseen.ts';
import { rememberChat } from './lastChat.ts';

const BLANK_AFTER_MS = 150;
const SLOW_AFTER_MS = 250;
const FRESH_QUESTION =
  'Start a new conversation? The Bot keeps its personality, habits, memories and skills, but this chat is cleared.';

export const openedBot = () => team.find(chatStore.state.botId);
export const saveDraft = () => drafts.keep(chatStore.state.botId, messageBox.words());

const readModel = (agentId: string) => callBrok('model', { agentId }, botModelSchema).catch(() => null);

function arriveAt(bot: Bot) {
  const wasChatOpen = isChatOpen();
  const isArrival = !wasChatOpen || chatStore.state.botId !== bot.id;
  saveDraft();
  if (!wasChatOpen) placeStore.show('chat');
  unseen.see(bot.id);
  chatStore.start(bot.id, isArrival, isArrival && !wasChatOpen);
  rememberChat(bot.id);
  messageBox.write(drafts.of(bot.id));
}

function settleSidePanel() {
  const tab = sidePanel.openTab;
  if (tab === 'computer' || tab === 'page' || tab === 'file') sidePanel.close();
  else if (tab && tab !== 'look') sidePanel.open(tab);
}

function movedToAnotherField(before: Element | null) {
  const now = document.activeElement;
  return now !== before && now instanceof HTMLInputElement && now.checkVisibility();
}

function waitForRows(isLatest: () => boolean) {
  const blank = setTimeout(() => isLatest() && chatStore.change({ isBlank: true }), BLANK_AFTER_MS);
  const slow = setTimeout(() => isLatest() && chatStore.change({ wait: 'slow' }), SLOW_AFTER_MS);
  return () => [blank, slow].forEach(clearTimeout);
}

let latestOpening = 0;

export async function openChat(botId: string) {
  readingAloud.stop();
  const bot = team.find(botId) ?? team.find(team.mainBot);
  if (!bot) return;
  const focusBefore = document.activeElement;
  messageBox.stopDictating();
  arriveAt(bot);
  const opening = ++latestOpening;
  const isLatest = () => opening === latestOpening;
  const wasShown = chatStore.isShown(bot.id);
  const stopWaiting = wasShown ? () => undefined : waitForRows(isLatest);
  if (!bot.room) void readModelAgain(bot.id);
  try {
    const loaded = await loadRows(bot.id);
    if (!isLatest()) return;
    chatStore.finish(loaded, wasShown && !isAtChatEnd());
  } catch (problem) {
    if (isLatest()) chatStore.change({ isLoading: false, wait: chatStore.state.isBlank ? 'failed' : 'none' });
    throw problem;
  } finally {
    stopWaiting();
  }
  settleSidePanel();
  if (!movedToAnotherField(focusBefore)) messageBox.focus();
}

export const showChat = (botId: string) => void attempt(() => openChat(botId));

export async function openMainChat() {
  if (!isChatOpen() || chatStore.state.botId !== team.mainBot) await openChat(team.mainBot);
}

export async function writeTo(botId: string, words: string) {
  await openChat(botId);
  messageBox.startWriting(words);
}

export async function interview() {
  dialogStore.close();
  await openMainChat();
  if (await messageBox.sayNow(INTERVIEW))
    await callBrok('welcome-met', {}, doneSchema).catch(() => undefined);
}

export const ask = (words: string) =>
  attempt(() => (words === INTERVIEW_WORDS ? interview() : messageBox.sayNow(words)));

export async function sayHello(botId: string) {
  await attempt(async () => {
    await openChat(botId);
    await callBrok('ready-hello', { id: botId }, doneSchema);
  });
}

export async function clearChat(botId: string) {
  await callBrok('fresh', { agentId: botId }, doneSchema);
  chatStore.forget(botId);
  await openChat(botId);
}
export async function startFresh(botId = chatStore.state.botId) {
  if (window.confirm(FRESH_QUESTION)) await clearChat(botId);
}

export async function chooseModel(model: string) {
  const { botId } = chatStore.state;
  const answer = await callBrok('model', { agentId: botId, model }, botModelSchema);
  if (chatStore.state.botId === botId) chatStore.setModel(answer);
  note(`${team.nameOf(botId) ?? 'Brok'} now thinks with ${answer.brain.name}`);
}
export async function readModelAgain(botId: string) {
  if (botId !== chatStore.state.botId) return;
  const model = await readModel(botId);
  if (model && botId === chatStore.state.botId) chatStore.setModel(model);
}

export const showEarlier = () => chatStore.loadEarlier().catch(noteProblem);
