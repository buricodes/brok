import { screen } from 'electron';
import type { BrowserWindow } from 'electron';
import { isMac } from '../lib/platform.ts';
import { notchBounds, notchDisplay } from './display.ts';
import { createOverlay, stayAbove } from './overlayWindow.ts';

const SETTLED_MS = 250;
const MOVED_MS = 300;
const FORCE_AGAIN_MS = 400;

let notch: BrowserWindow | null = null;
let topOffset: number | null = null;
let settling: NodeJS.Timeout | undefined;

export const notchWindow = () => (notch && !notch.isDestroyed() ? notch : null);

export function tellNotch(channel: string, ...given: unknown[]) {
  notchWindow()?.webContents.send(channel, ...given);
}

export function syncTopOffset() {
  const window = notchWindow();
  if (!window) return;
  const offset = Math.max(0, notchDisplay().bounds.y - window.getBounds().y);
  if (offset === topOffset) return;
  topOffset = offset;
  window.webContents.send('top-offset', offset);
}

function moveToDisplay() {
  const window = notchWindow();
  if (!window) return null;
  window.setBounds(notchBounds());
  setTimeout(syncTopOffset, MOVED_MS);
  return window;
}

function followDisplays(onMoved: () => void) {
  const reposition = () => {
    clearTimeout(settling);
    settling = setTimeout(() => {
      const window = moveToDisplay();
      if (!window) return;
      stayAbove(window);
      onMoved();
    }, SETTLED_MS);
  };
  screen.on('display-metrics-changed', reposition);
  screen.on('display-added', reposition);
  screen.on('display-removed', reposition);
}

interface NotchEvents {
  onLoaded: () => void;
  onMoved: () => void;
}

export function createNotch({ onLoaded, onMoved }: NotchEvents) {
  const window = createOverlay({
    bounds: notchBounds(),
    page: 'notch',
    preload: 'notch',
    show: true,
  });
  notch = window;
  window.webContents.on('did-finish-load', () => {
    topOffset = null;
    syncTopOffset();
    onLoaded();
  });
  if (!isMac) return;
  window.on('move', syncTopOffset);
  window.on('resize', syncTopOffset);
  window.once('ready-to-show', moveToDisplay);
  window.webContents.once('did-finish-load', moveToDisplay);
  setTimeout(moveToDisplay, FORCE_AGAIN_MS);
  followDisplays(onMoved);
}
