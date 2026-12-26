import { app } from 'electron';
import { stayAwakeForWork } from './awake/index.ts';
import { listenForBar, prepareBar } from './bar/index.ts';
import { trackDay } from './day/index.ts';
import { installTypingHelper, listenForDictation, watchKeys } from './dictation/index.ts';
import { trackFocus } from './focus/index.ts';
import { isMac } from './lib/platform.ts';
import { listenForPointing } from './macWork/index.ts';
import { allowCallSound, listenForCallSound, noticeCalls } from './meetings/index.ts';
import { keyHelper, macHelper } from './native/index.ts';
import {
  createNotch,
  listenForCards,
  listenForMarks,
  listenForMouse,
  listenToStages,
  syncStages,
  tellSounds,
} from './notch/index.ts';
import { startRightClick } from './rightClick/index.ts';
import { startServer } from './server/index.ts';
import { listenForAppEvents } from './startup/events.ts';
import { openAtLogin } from './startup/openAtLogin.ts';
import { registerShortcuts } from './startup/shortcuts.ts';
import { tellWhenAwake } from './startup/wake.ts';
import { listenForTopBar, startTopBar } from './topbar/index.ts';
import { listenForTranslate } from './translate/index.ts';
import { createTray } from './tray/index.ts';
import { letWindowPickFolders, openMain, startBrok } from './window/index.ts';

const PREPARE_BAR_MS = 3000;

function listen() {
  listenForAppEvents();
  letWindowPickFolders();
  listenForMouse();
  listenForMarks();
  listenForCards();
  listenToStages();
  listenForPointing();
  listenForCallSound();
  listenForDictation();
  listenForTranslate();
  listenForTopBar();
  listenForBar();
}

function prepareMac() {
  app.dock?.hide();
  installTypingHelper();
  openAtLogin();
}

async function openWindow() {
  const isUp = await startBrok();
  if (isUp && process.argv.includes('--login')) openMain();
}

function start() {
  trackDay();
  if (isMac) prepareMac();
  createNotch({ onLoaded: tellSounds, onMoved: syncStages });
  if (isMac) allowCallSound();
  if (isMac && macHelper) noticeCalls();
  createTray();
  openWindow();
  registerShortcuts();
  setTimeout(prepareBar, PREPARE_BAR_MS);
  if (isMac && macHelper && keyHelper) startRightClick();
  watchKeys();
  startServer();
  startTopBar();
  trackFocus();
  tellWhenAwake();
  stayAwakeForWork();
}

listen();
app.whenReady().then(start);
