import { BrowserWindow, ipcMain, screen } from 'electron';
import { pageFile, preloadFile } from '../lib/appFolder.ts';
import { notchWindow, tellNotch } from '../notch/notchWindow.ts';

const SIZE = { width: 620, height: 80 };
const FROM_TOP = 0.22;
const LONGEST_HINT = 80;

export interface About {
  app?: string;
  here?: boolean;
  text?: string;
}

let bar: BrowserWindow | null = null;
let about: About | null = null;

function barBounds() {
  const notch = notchWindow();
  const display = notch ? screen.getDisplayMatching(notch.getBounds()) : screen.getPrimaryDisplay();
  const { x, y, width, height } = display.workArea;
  return {
    x: Math.round(x + (width - SIZE.width) / 2),
    y: Math.round(y + height * FROM_TOP),
    ...SIZE,
  };
}

function createBar() {
  const window = new BrowserWindow({
    ...barBounds(),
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
    webPreferences: { preload: preloadFile('bar') },
  });
  window.setAlwaysOnTop(true, 'pop-up-menu');
  window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  window.on('blur', closeBar);
  window.on('closed', () => {
    bar = null;
  });
  window.loadFile(pageFile('bar'));
  return window;
}

export function prepareBar() {
  bar ??= createBar();
  return bar;
}

function closeBar() {
  if (bar?.isVisible()) bar.hide();
}

const hintFor = ({ app, here, text = '' }: About) => ({
  app,
  here: !!here,
  text: text.replace(/\s+/g, ' ').trim().slice(0, LONGEST_HINT),
});

export function openBar(given?: About) {
  if (bar?.isVisible()) return closeBar();
  about = given?.app ? given : null;
  const window = prepareBar();
  window.setBounds(barBounds());
  const show = () => {
    window.show();
    window.focus();
    window.webContents.focus();
    window.webContents.send('bar-open', about && hintFor(about));
  };
  if (window.webContents.isLoading()) window.webContents.once('did-finish-load', show);
  else show();
}

export function withAbout(text: string, given: About | null) {
  if (!given) return text;
  const { app, here, text: selected = '' } = given;
  if (here) return `${text}\n\n(This is about what is in front of me in ${app}. Use look_here.)`;
  return `> Selected in ${app}: ${selected.replace(/\s*\n\s*/g, ' ').trim()}\n\n${text}`;
}

function send(given: unknown) {
  closeBar();
  if (!given) return;
  const text = String(given);
  const words = withAbout(text, about);
  about = null;
  tellNotch('typed', words, text);
}

export function listenForBar() {
  ipcMain.on('bar-close', closeBar);
  ipcMain.on('open-bar', () => openBar());
  ipcMain.on('bar-send', (_event, text) => send(text));
}
