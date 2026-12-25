import { app, BrowserWindow, nativeTheme, shell } from 'electron';
import { BROK } from '../brok/index.ts';
import { inAppFolder, preloadFile } from '../lib/appFolder.ts';
import { isMac } from '../lib/platform.ts';
import { hasOrigin, isWebLink } from './links.ts';

const DOCK_AGAIN_MS = [600, 2000];

let main: BrowserWindow | null = null;

export const mainWindow = () => (main && !main.isDestroyed() ? main : null);

function showDock() {
  const { dock } = app;
  if (!dock) return;
  dock.show();
  for (const ms of DOCK_AGAIN_MS)
    setTimeout(() => {
      if (mainWindow() && !dock.isVisible()) dock.show();
    }, ms);
}

const frameOptions = () =>
  isMac
    ? ({ titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 18, y: 18 } } as const)
    : { autoHideMenuBar: true, icon: inAppFolder('icon.png') };

function createMain() {
  return new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 820,
    minHeight: 560,
    show: false,
    title: 'Brok',
    ...frameOptions(),
    backgroundColor: '#0f0f10',
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      spellcheck: true,
      preload: preloadFile('window'),
    },
  });
}

function keepOnBrok({ webContents }: BrowserWindow) {
  webContents.setWindowOpenHandler(({ url }) => {
    if (isWebLink(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  webContents.on('will-navigate', (event, url) => {
    if (hasOrigin(url, BROK)) return;
    event.preventDefault();
    if (isWebLink(url)) shell.openExternal(url);
  });
}

export function openMain() {
  const open = mainWindow();
  if (open) {
    if (open.isMinimized()) open.restore();
    showDock();
    open.show();
    open.focus();
    return open;
  }
  nativeTheme.themeSource = 'dark';
  const window = createMain();
  main = window;
  keepOnBrok(window);
  window.once('ready-to-show', () => window.show());
  window.on('closed', () => {
    main = null;
    app.dock?.hide();
  });
  showDock();
  window.loadURL(`${BROK}/brok/app`).catch(() => {});
  return window;
}
