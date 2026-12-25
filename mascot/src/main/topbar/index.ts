import { ipcMain, screen, shell } from 'electron';
import { z } from 'zod';
import { isMac } from '../lib/platform.ts';
import { wait } from '../lib/wait.ts';
import { askMacLater, macHelper } from '../native/index.ts';
import { notchDisplay, syncTopOffset, tellNotch } from '../notch/index.ts';
import { isOn } from '../prefs/index.ts';
import { rowOfColours } from '../screen/index.ts';
import { anything } from '../lib/read.ts';
import { blend } from './colours.ts';
import { barIcons, readIcons } from './icons.ts';
import { askForMusic, controlMusic, currentMusic, openPlayer } from './music.ts';
import { currentSound, readSound, setLevel } from './sound.ts';

const NEAR = 40;
const EDGE = 3;
const LOWEST_BAR = 20;
const COLOURS_EVERY_MS = 30_000;
const BAR_DOWN_MS = 450;
const FIRST_READ_MS = 4000;
const PANES = new Map<unknown, string>([
  ['wifi', 'com.apple.wifi-settings-extension'],
  ['sound', 'com.apple.Sound-Settings.extension'],
  ['battery', 'com.apple.Battery-Settings.extension'],
  ['automation', 'com.apple.preference.security?Privacy_Automation'],
]);

const asked = z.object({ what: z.string(), value: anything });

const bar = {
  isShown: false,
  isMacsBar: false,
  height: 33,
  lastHeight: 0,
  notchWidth: 380,
  mouse: { x: 0, y: 0 },
  colours: null as string[] | null,
};
let lastSent = '';
let isTinting = false;
let tintedAt = 0;

function send(menu = false) {
  const { isShown, isMacsBar, height, mouse, colours } = bar;
  const { items, menus } = barIcons();
  const state = {
    shown: isShown,
    mac: isMacsBar,
    menu,
    items: isShown ? items : [],
    menus,
    ...mouse,
    height,
    colours,
    sound: currentSound(),
    music: currentMusic(),
  };
  const key = JSON.stringify(state);
  if (key === lastSent) return;
  lastSent = key;
  tellNotch('top-bar', state);
}

async function readColours() {
  if (isTinting || Date.now() - tintedAt < COLOURS_EVERY_MS) return;
  isTinting = true;
  try {
    await wait(BAR_DOWN_MS);
    if (!bar.isShown) return;
    const row = await rowOfColours(notchDisplay(), Math.round(bar.height) - EDGE);
    if (!row || !bar.isShown) return;
    tintedAt = Date.now();
    bar.colours = blend(row);
    send();
  } catch {
  } finally {
    isTinting = false;
  }
}

function mouseOnDisplay() {
  const { bounds, internal } = notchDisplay();
  const mouse = screen.getCursorScreenPoint();
  const x = mouse.x - bounds.x;
  const y = mouse.y - bounds.y;
  return { x, y, bounds, internal, isAcross: x >= 0 && x < bounds.width && y >= 0 };
}

async function readBar({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
  return askMacLater('topBar', { x, y, w: width, h: height });
}

async function look() {
  const { x, y, bounds, internal, isAcross } = mouseOnDisplay();
  const isWanted = isOn('topBar') && internal;
  const isNear = isWanted && isAcross && y < NEAR;
  if (!isNear && !bar.isShown) return;
  const seen = isWanted ? await readBar(bounds) : null;
  const shown = seen?.shown && (isNear || seen.hides) ? seen : null;
  bar.isShown = !!shown;
  if (shown && shown.high >= LOWEST_BAR && shown.high === bar.lastHeight) bar.height = shown.high;
  bar.lastHeight = shown?.high ?? 0;
  if (shown) {
    readIcons(bounds);
    readColours();
  }
  const isBesideNotch = Math.abs(x - bounds.width / 2) > bar.notchWidth / 2 + 6;
  bar.isMacsBar = !!shown?.hides && (bar.isMacsBar || isBesideNotch);
  bar.mouse = { x, y };
  syncTopOffset();
  send(!!seen?.menu);
}

function lookAgainAfter() {
  if (bar.isShown) return 60;
  const { y, isAcross } = mouseOnDisplay();
  return isAcross && y <= EDGE ? 40 : 180;
}

async function loop() {
  await look().catch(() => {});
  setTimeout(loop, lookAgainAfter());
}

async function refresh(value: unknown) {
  if (value === 'sound') await readSound().catch(() => {});
  if (value === 'music' && !(await askForMusic())) return;
  send();
}

function open(value: unknown) {
  if (value === 'music' && openPlayer()) return;
  if (value === 'clock') {
    shell.openPath('/System/Applications/Calendar.app');
    return;
  }
  const pane = PANES.get(value);
  if (pane) shell.openExternal(`x-apple.systempreferences:${pane}`);
}

async function answer(given: unknown) {
  const { data } = asked.safeParse(given);
  if (!data) return;
  const { what, value } = data;
  if (what === 'hello') lastSent = '';
  if (what === 'width') bar.notchWidth = Number(value) || bar.notchWidth;
  if (what === 'look') await refresh(value);
  if (what === 'level') await setLevel(value);
  if (what === 'music' && (await controlMusic(value))) send();
  if (what === 'open') open(value);
}

export function listenForTopBar() {
  if (isMac && macHelper) ipcMain.on('top-bar-do', (_event, given) => answer(given));
}

export function startTopBar() {
  if (!isMac || !macHelper) return;
  loop();
  setTimeout(() => readIcons(notchDisplay().bounds), FIRST_READ_MS);
}

export function hideTopBar() {
  bar.isShown = false;
  bar.isMacsBar = false;
  send();
}
