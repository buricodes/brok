import fs from 'node:fs';
import path from 'node:path';
import { app, clipboard, ipcMain, shell } from 'electron';
import { z } from 'zod';
import { postToBrok } from '../brok/index.ts';
import { anything, asText } from '../lib/read.ts';
import { tellNotch } from './notchWindow.ts';

const ITEMS_AT_MOST = 12;
const LONGEST_NAME = 60;
const NO_NAME = 'Brok card';

const saveSchema = z.object({ name: asText, text: asText, ext: anything });
const stateSchema = z.object({ id: anything, gone: anything, done: anything });

export function showCard(card: object) {
  tellNotch('cue', 'card');
  tellNotch('card', card);
}

export const safeFileName = (name: string) =>
  (name || NO_NAME)
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LONGEST_NAME) || NO_NAME;

export function freeFile(folder: string, name: string, extension: string) {
  let file = path.join(folder, `${name}.${extension}`);
  for (let i = 2; fs.existsSync(file); i++) file = path.join(folder, `${name} ${i}.${extension}`);
  return file;
}

function saveCard(given: unknown) {
  const { name, text, ext } = saveSchema.parse(given);
  const file = freeFile(app.getPath('downloads'), safeFileName(name), ext === 'csv' ? 'csv' : 'md');
  fs.writeFileSync(file, text);
  shell.showItemInFolder(file);
  return path.basename(file);
}

function reportCard(given: unknown) {
  const { data } = stateSchema.safeParse(given);
  if (!data?.id) return;
  const done = Array.isArray(data.done) ? data.done.slice(0, ITEMS_AT_MOST) : undefined;
  postToBrok('/brok/card/state', { id: String(data.id), gone: !!data.gone, done }).catch(() => {});
}

export function listenForCards() {
  ipcMain.on('card-copy', (_event, text) => clipboard.writeText(String(text || '')));
  ipcMain.on('card-send', (_event, text) => {
    if (text) tellNotch('typed', String(text));
  });
  ipcMain.on('card-state', (_event, given) => reportCard(given));
  ipcMain.handle('card-save', (_event, given) => saveCard(given));
}
