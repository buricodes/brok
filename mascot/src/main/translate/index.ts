import { ipcMain, systemPreferences } from 'electron';
import { postToBrok } from '../brok/index.ts';
import { lastOtherApp, userApp } from '../focus/lastApp.ts';
import { messageOf, writeLog } from '../lib/log.ts';
import { askMac, askMacLater, macHelper } from '../native/index.ts';
import type { Frame, TextLine } from '../native/types.ts';
import { tellNotch } from '../notch/notchWindow.ts';
import { trayChanged } from '../lib/trayChanges.ts';
import { isForeign, isInChat, linesInside, takeLines } from './lines.ts';
import { readPicture } from './readPicture.ts';
import { Conversation, translation } from './state.ts';
import type { FoundLine } from './state.ts';

const LOOK_EVERY_MS = 1500;
const PICTURE_EVERY_MS = 5000;
const ENOUGH_LINES = 5;
const ANSWER_MS = 20_000;
const NEEDS_ACCESS =
  'Brok needs Accessibility to read this chat. Turn Brok on in Privacy and Security, Accessibility.';

let conversation = new Conversation();
let timer: NodeJS.Timeout | undefined;
let isBusy = false;
let lastPictureAt = 0;

const share = () =>
  tellNotch('translate', {
    on: translation.isOn,
    lang: translation.language,
    items: conversation.shown,
  });

export function leaveChat() {
  if (!conversation.pid) return;
  try {
    askMac('lines', { pid: conversation.pid, enhanced: false });
  } catch {}
}

export function setTranslate(on: boolean) {
  translation.isOn = on;
  clearInterval(timer);
  timer = undefined;
  if (!on) leaveChat();
  conversation = new Conversation();
  if (on) {
    timer = setInterval(look, LOOK_EVERY_MS);
    look();
  }
  share();
  trayChanged();
}

export const toggleTranslate = () => setTranslate(!translation.isOn);

async function readLines(window: Frame, all: TextLine[]) {
  const lines = linesInside(window, all);
  const mayPicture =
    lines.length < ENOUGH_LINES &&
    Date.now() - lastPictureAt > PICTURE_EVERY_MS &&
    systemPreferences.getMediaAccessStatus('screen') === 'granted';
  if (!mayPicture) return lines;
  lastPictureAt = Date.now();
  const pictured = await readPicture(window).catch(() => []);
  return pictured.some(isForeign) ? pictured.filter(isInChat(window)) : lines;
}

interface Translated {
  language?: string;
  items?: { id: unknown; en?: string }[];
}

const askForTranslation = (items: FoundLine[]): Promise<Translated> =>
  postToBrok('/brok/translate', { items }, ANSWER_MS)
    .then(response => response.json())
    .catch(() => ({ items: [] }));

async function translateNew(current: Conversation, lines: FoundLine[]) {
  if (!lines.length) return;
  const { language, items = [] } = await askForTranslation(lines);
  if (current !== conversation) return;
  if (language && !/english/i.test(language)) translation.language = language;
  current.keep(lines, new Map(items.map(({ id, en = '' }) => [String(id), en])));
  share();
}

async function lookAt(current: Conversation, pid: number) {
  if (current.pid !== pid) {
    if (current.pid) await askMacLater('lines', { pid: current.pid, enhanced: false }).catch(() => {});
    current.pid = pid;
    current.isFirstLook = true;
  }
  const { window, lines = [], error } = await askMacLater('lines', { pid, enhanced: true });
  if (current !== conversation) return;
  if (error === 'accessibility') {
    if (current.warn(NEEDS_ACCESS)) share();
    return;
  }
  if (!window) return;
  await translateNew(current, takeLines(window, await readLines(window, lines), current));
}

async function look() {
  if (!translation.isOn || isBusy || !macHelper) return;
  isBusy = true;
  try {
    const target = userApp() || lastOtherApp();
    if (target) await lookAt(conversation, target.pid);
  } catch (error) {
    writeLog(`translate: ${messageOf(error)}`);
  } finally {
    isBusy = false;
  }
}

export function listenForTranslate() {
  ipcMain.on('translate-set', (_event, on) => setTranslate(!!on));
}

export { translation } from './state.ts';
