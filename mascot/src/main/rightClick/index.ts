import { ipcMain } from 'electron';
import type { Point } from 'electron';
import { z } from 'zod';
import { focusedTitle } from '../dictation/index.ts';
import { OFF_LIMITS } from '../hands/index.ts';
import { messageOf, writeLog } from '../lib/log.ts';
import { askMac } from '../native/index.ts';
import { notchWindow, showSelection } from '../notch/index.ts';
import { isOn } from '../prefs/index.ts';
import { Sender } from '../send/index.ts';
import { anything } from '../lib/read.ts';
import { createActions } from './actions.ts';
import { canPutBack } from './rewrite.ts';
import type { RightClickJob } from './rewrite.ts';
import { readChosen } from './selection.ts';
import type { Chosen } from './selection.ts';
import * as Panel from './window.ts';

const LOOK_EVERY_MS = 40;
const PREPARE_MS = 3500;
const LOOKS_BEFORE_RETRY = 250;
const LONGEST_SHOWN = 400;

const askedSchema = z.object({ what: z.string(), data: anything });

let job: RightClickJob | null = null;
let turn = 0;

function nextTurn() {
  const mine = ++turn;
  return () => mine === turn;
}

function currentJob() {
  if (!job) throw new Error('nothing was right clicked');
  return job;
}

const sender = new Sender({
  async card(card, at) {
    await Panel.loadedWindow();
    nextTurn();
    showSelection(null);
    await Panel.showCard(card, at);
  },
  pill: Panel.showPill,
  hide: Panel.hide,
  cardFault: text => Panel.tell({ kind: 'fault', text }),
  sent: Panel.showSent,
});

function showMenu({ app, chosen, at }: RightClickJob) {
  const { text, isSecure, isEditable, by } = chosen;
  Panel.moveTo(at);
  Panel.bringForward(true);
  Panel.tellHere('menu', {
    app: app.name,
    text: text.slice(0, LONGEST_SHOWN),
    some: !!text.trim(),
    secure: !!isSecure,
    editable: isEditable !== false,
    canPutBack: canPutBack(app, text),
  });
  writeLog(`right click menu app=${app.name} selected=${text.length} by=${by || 'none'}`);
}

async function openMenu(at: Point) {
  const isCurrent = nextTurn();
  showSelection(null);
  Panel.hide();
  const app = askMac('front');
  if (!app.pid) return;
  Panel.prepareWindow();
  const isOffLimits = OFF_LIMITS.has(app.bundleId);
  const looked = isOffLimits ? null : sender.under.find(at, app);
  const title = isOffLimits ? '' : focusedTitle();
  const chosen: Chosen = isOffLimits ? { isSecure: true, text: '' } : await readChosen(app, title);
  if (!isCurrent()) return;
  await Panel.loadedWindow();
  job = { app, title, at, looked, chosen };
  showMenu(job);
}

function listenForActions() {
  const actions = createActions(sender, { current: currentJob, next: nextTurn });
  ipcMain.on('anywhere', async (event, given) => {
    const { data: asked } = askedSchema.safeParse(given);
    if (!asked || !Panel.isOurs(event.sender) || !Object.hasOwn(actions, asked.what)) return;
    try {
      await actions[asked.what]?.(asked.data);
    } catch (error) {
      writeLog(`right click ${asked.what} failed: ${messageOf(error)}`);
      showSelection(null);
      Panel.hide();
    }
  });
}

function watchRightClicks() {
  let isArmed = false;
  let looksLeft = 0;
  let lastSeen = 0;
  setInterval(() => {
    const isWanted = isOn('rightClick');
    if (isWanted !== isArmed && looksLeft-- <= 0) {
      isArmed = !!askMac('rightTap', { on: isWanted }).ok && isWanted;
      looksLeft = isArmed === isWanted ? 0 : LOOKS_BEFORE_RETRY;
    }
    if (!isArmed) return;
    const { seq, x, y } = askMac('rightHit');
    if (seq === lastSeen) return;
    lastSeen = seq;
    openMenu({ x, y }).catch(error => writeLog(`right click failed: ${messageOf(error)}`));
  }, LOOK_EVERY_MS);
}

export function startRightClick() {
  ipcMain.on('dropped', (event, given) => {
    if (event.sender !== notchWindow()?.webContents) return;
    sender.dropped(given).catch(error => writeLog(`drop: ${messageOf(error)}`));
  });
  listenForActions();
  watchRightClicks();
  setTimeout(Panel.prepareWindow, PREPARE_MS);
}
