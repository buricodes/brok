import os from 'node:os';
import path from 'node:path';
import { app, Menu, nativeImage, shell, Tray } from 'electron';
import type { MenuItemOptions } from 'electron';
import { inAppFolder } from '../../mascot/src/main/lib/appFolder.ts';
import { openMain } from '../../mascot/src/main/window/index.ts';
import { isAutostartOn, setAutostart } from './autostart.ts';

const ICON_SIZE = { width: 22, height: 22 };
const LINE: MenuItemOptions = { type: 'separator' };

let tray: Tray | null = null;

export const hasTray = () => !!tray;

const logsFolder = () =>
  path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local/share'), 'brok', 'logs');

const menu = () =>
  Menu.buildFromTemplate([
    { label: 'Open Brok', click: () => openMain() },
    LINE,
    {
      label: 'Start Brok when I log in',
      type: 'checkbox',
      checked: isAutostartOn(),
      click({ checked }) {
        setAutostart(checked);
        tray?.setContextMenu(menu());
      },
    },
    { label: 'Open logs folder', click: () => shell.openPath(logsFolder()) },
    LINE,
    { label: 'Quit Brok', click: () => app.quit() },
  ]);

export function createTray() {
  try {
    tray = new Tray(nativeImage.createFromPath(inAppFolder('tray.png')).resize(ICON_SIZE));
  } catch {
    return;
  }
  tray.setToolTip('Brok');
  tray.setContextMenu(menu());
  tray.on('click', () => openMain());
}
