import { BrowserWindow, screen } from 'electron';
import type { Point, WebContents } from 'electron';
import { pageFile, preloadFile } from '../lib/appFolder.ts';
import { notchDisplay } from '../notch/index.ts';
import type { Pill, SendCard, SentNote } from '../send/index.ts';

const WIDTH = 400;
const HEIGHT = 560;
const PADDING = 60;
const NOTCH_WIDTH = 480;
const UNDER_NOTCH = 30;

let window: BrowserWindow | null = null;
let origin: Point | null = null;
let view = 0;

const current = () => (window && !window.isDestroyed() ? window : null);
export const isOurs = (sender: WebContents) => current()?.webContents === sender;
export const isShowing = (asked: unknown) => asked === view;

export function tell(message: { kind: string } & Record<string, unknown>) {
  current()?.webContents.send('anywhere', message.kind === 'blur' ? message : { ...message, view: ++view });
}
export const tellHere = (kind: string, message: object) => tell({ kind, at: origin, ...message });

function createWindow() {
  const created = new BrowserWindow({
    width: WIDTH,
    height: HEIGHT,
    type: 'panel',
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    webPreferences: { preload: preloadFile('anywhere'), backgroundThrottling: false },
  });
  created.setAlwaysOnTop(true, 'pop-up-menu');
  created.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  created.on('blur', () => tell({ kind: 'blur' }));
  created.on('closed', () => {
    window = null;
  });
  created.loadFile(pageFile('anywhere'));
  return created;
}

export function prepareWindow() {
  window = current() ?? createWindow();
  return window;
}

export async function loadedWindow() {
  const { webContents } = prepareWindow();
  if (webContents.isLoading())
    await new Promise<void>(resolve => webContents.once('did-finish-load', resolve));
}

export function placeFor(at: Point) {
  const { bounds } = screen.getDisplayNearestPoint({ x: Math.round(at.x), y: Math.round(at.y) });
  const right = bounds.x + bounds.width;
  const bottom = bounds.y + bounds.height;
  const x = Math.round(at.x + WIDTH - PADDING > right ? at.x - WIDTH + PADDING : at.x - PADDING);
  const y = Math.round(at.y + HEIGHT - PADDING > bottom ? at.y - HEIGHT + PADDING : at.y - PADDING);
  return {
    x: Math.max(bounds.x, Math.min(right - WIDTH, x)),
    y: Math.max(bounds.y, Math.min(bottom - HEIGHT, y)),
    width: WIDTH,
    height: HEIGHT,
  };
}

export function moveTo(at: Point) {
  const place = placeFor(at);
  origin = { x: at.x - place.x, y: at.y - place.y };
  prepareWindow().setBounds(place);
}

function placeUnderNotch() {
  const { x, y, width } = notchDisplay().bounds;
  return {
    x: Math.round(x + (width - NOTCH_WIDTH) / 2),
    y: y + UNDER_NOTCH,
    width: NOTCH_WIDTH,
    height: HEIGHT,
  };
}

function setLevel(inNotch: boolean) {
  prepareWindow().setAlwaysOnTop(true, inNotch ? 'screen-saver' : 'pop-up-menu', inNotch ? 1 : 0);
}

export function bringForward(takesKeyboard: boolean) {
  const shown = prepareWindow();
  shown.setIgnoreMouseEvents(!takesKeyboard, { forward: true });
  if (!takesKeyboard) return shown.showInactive();
  shown.show();
  shown.focus();
  shown.webContents.focus();
}

export function hide() {
  const shown = current();
  if (!shown?.isVisible()) return;
  shown.hide();
  setLevel(false);
}

export function takeMouse(takes: boolean) {
  current()?.setIgnoreMouseEvents(!takes, { forward: true });
}

export function showPill(pill: Pill) {
  bringForward(false);
  tellHere('pill', pill);
}

export function showResult(result: { title: string; text: string }) {
  bringForward(true);
  tellHere('result', result);
}

export function showSent(note: SentNote) {
  if (note.inNotch) return hide();
  bringForward(false);
  tellHere('sent', note);
}

export async function showCard(card: SendCard, at?: Point) {
  await loadedWindow();
  setLevel(card.inNotch);
  if (card.inNotch) prepareWindow().setBounds(placeUnderNotch());
  else if (at) moveTo(at);
  bringForward(true);
  tellHere('card', card);
}
