import { app, globalShortcut } from 'electron';
import { stopBackend } from '../../mascot/src/main/backend/index.ts';
import { letWindowPickFolders, openMain, startBrok } from '../../mascot/src/main/window/index.ts';
import { autostartOnFirstRun } from './autostart.ts';
import { createTray, hasTray } from './tray.ts';

function listen() {
  letWindowPickFolders();
  app.on('second-instance', () => openMain());
  app.on('window-all-closed', () => {
    if (!hasTray()) app.quit();
  });
  app.on('before-quit', () => stopBackend());
  app.on('will-quit', () => globalShortcut.unregisterAll());
}

async function start() {
  autostartOnFirstRun();
  createTray();
  try {
    globalShortcut.register('Control+Alt+B', () => openMain());
  } catch {}
  await startBrok();
  if (!process.argv.includes('--hidden')) openMain();
}

app.setName('Brok');
if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}
listen();
app.whenReady().then(start);
