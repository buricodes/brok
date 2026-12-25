import { ipcMain, session } from 'electron';
import { postToBrok } from '../brok/index.ts';
import { messageOf, writeLog } from '../lib/log.ts';
import { askMacLater } from '../native/index.ts';
import { notchWindow } from '../notch/notchWindow.ts';
import { watchCalls } from './watchCalls.ts';

export function allowCallSound() {
  session.defaultSession.setDisplayMediaRequestHandler(({ frame }, done) => {
    const notch = notchWindow();
    if (!notch || !frame || frame !== notch.webContents.mainFrame) return done(null);
    done({ video: frame, audio: 'loopback' });
  });
}

export function listenForCallSound() {
  ipcMain.handle('open-call', event => {
    const notch = notchWindow();
    if (!notch || event.sender !== notch.webContents) return false;
    return notch.webContents.executeJavaScript('openCallSound()', true).catch(error => {
      writeLog(`call sound: ${messageOf(error)}`);
      return false;
    });
  });
}

export const noticeCalls = () =>
  watchCalls(askMacLater, news => {
    postToBrok('/brok/app/meet-call', news).catch(() => {});
  });
