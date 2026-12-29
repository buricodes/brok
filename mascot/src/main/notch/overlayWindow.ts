import { BrowserWindow } from 'electron';
import type { Rectangle } from 'electron';
import { pageFile, preloadFile } from '../lib/appFolder.ts';

interface Overlay {
  bounds: Rectangle;
  page: string;
  preload: string;
  show: boolean;
}

export function createOverlay({ bounds, page, preload, show }: Overlay) {
  const window = new BrowserWindow({
    ...bounds,
    type: 'panel',
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    movable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    fullscreenable: false,
    focusable: false,
    enableLargerThanScreen: true,
    show,
    webPreferences: { preload: preloadFile(preload), backgroundThrottling: false },
  });
  stayAbove(window);
  window.setIgnoreMouseEvents(true, { forward: true });
  window.loadFile(pageFile(page));
  return window;
}

export function stayAbove(window: BrowserWindow) {
  window.setAlwaysOnTop(true, 'screen-saver');
  window.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
}
