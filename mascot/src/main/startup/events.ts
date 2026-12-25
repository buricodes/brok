import fs from 'node:fs';
import { app, globalShortcut, ipcMain } from 'electron';
import { wait } from '../lib/wait.ts';
import { leaveChat } from '../translate/index.ts';
import { openMain, openSharedBot, showInWindow } from '../window/index.ts';

const SETTLED_MS = 4000;
const SHARED_BOT_MS = 4500;
const LARGEST_BOT = 2e6;

const startedAt = Date.now();
const sinceStart = () => Date.now() - startedAt;

async function openBotFile(file: string) {
  await app.whenReady();
  await wait(Math.max(0, SHARED_BOT_MS - sinceStart()));
  const isTooLarge = fs.statSync(file).size > LARGEST_BOT;
  openSharedBot(isTooLarge ? '' : fs.readFileSync(file, 'utf8'));
}

export function listenForAppEvents() {
  app.on('open-file', (event, file) => {
    event.preventDefault();
    if (/\.brokbot$/i.test(file)) openBotFile(file).catch(() => {});
  });
  app.on('window-all-closed', () => {});
  app.on('activate', () => {
    if (sinceStart() > SETTLED_MS) openMain();
  });
  app.on('will-quit', () => {
    leaveChat();
    globalShortcut.unregisterAll();
  });
  ipcMain.on('open-app', (_event, target) => showInWindow(target));
  ipcMain.on('quit', () => app.quit());
}
