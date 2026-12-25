import type { BrowserWindow } from 'electron';
import { wait } from '../lib/wait.ts';

const LOAD_MS = 25_000;
const LEFT_FOR_ANOTHER_PAGE = -3;

export const within = <Result>(promise: Promise<Result>, ms: number) =>
  Promise.race([
    promise,
    wait(ms).then((): never => {
      throw new Error('slow');
    }),
  ]);

export function load(window: BrowserWindow, url: string) {
  return new Promise<{ status: number; failed: number }>(resolve => {
    const { webContents } = window;
    let status = 0;
    let failed = 0;
    let hasArrived = false;
    const timer = setTimeout(finish, LOAD_MS);
    function finish() {
      clearTimeout(timer);
      webContents.off('did-navigate', onNavigate);
      webContents.off('did-fail-load', onFail);
      webContents.off('did-stop-loading', onStop);
      resolve({ status, failed });
    }
    function onNavigate(_event: unknown, address: string, code: number) {
      if (address === 'about:blank') return;
      hasArrived = true;
      status = code;
    }
    function onFail(_event: unknown, code: number, _text: string, _url: string, isMainFrame: boolean) {
      if (!isMainFrame || code === LEFT_FOR_ANOTHER_PAGE) return;
      failed = code;
      finish();
    }
    function onStop() {
      if (hasArrived) finish();
    }
    webContents.on('did-navigate', onNavigate);
    webContents.on('did-fail-load', onFail);
    webContents.on('did-stop-loading', onStop);
    window.loadURL(url).catch(() => {});
  });
}
