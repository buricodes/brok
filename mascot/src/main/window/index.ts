import { dialog, ipcMain } from 'electron';
import { ensureBackend } from '../backend/index.ts';
import { askBrok, BROK } from '../brok/index.ts';
import { mainWindow, openMain } from './mainWindow.ts';
import { allowMedia } from './permissions.ts';

export function letWindowPickFolders() {
  ipcMain.handle('pick-folders', async event => {
    const window = mainWindow();
    if (!window || event.sender !== window.webContents) return [];
    const picked = await dialog.showOpenDialog(window, {
      properties: ['openDirectory', 'multiSelections'],
      buttonLabel: 'Add',
    });
    return picked.filePaths;
  });
}

export async function startBrok() {
  allowMedia();
  const isUp = await ensureBackend();
  if (!isUp) return false;
  try {
    const status = await (await askBrok(`${BROK}/brok/status`)).json();
    if (status.needsSetup) openMain();
  } catch {}
  return true;
}

export { mainWindow, openMain } from './mainWindow.ts';
export { openSharedBot, showInWindow } from './showInWindow.ts';
