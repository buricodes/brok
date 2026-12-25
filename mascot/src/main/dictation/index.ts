import { clipboard, ipcMain } from 'electron';
import { z } from 'zod';
import { appInFront } from '../focus/lastApp.ts';
import { writeLog } from '../lib/log.ts';
import { isMac } from '../lib/platform.ts';
import { keyHelper } from '../native/index.ts';
import { anything } from '../lib/read.ts';
import { hasFieldMoved, stopWatchingField } from './field.ts';
import { listenForLanguage } from './language.ts';
import { polish, runCommand } from './polish.ts';
import { backspace, pasteText, typeFlowing, typeNow, typeWithHelper } from './typing.ts';

const replaceSchema = z.object({ from: z.string(), to: z.string(), target: z.number().nullish() });
const liveSchema = z.object({ back: z.number(), text: anything });

function insertText(given: unknown) {
  if (!isMac || !given) return;
  const text = String(given);
  if (!keyHelper) return typeWithHelper(text);
  writeLog(`keytap trusted=${keyHelper.trusted()} len=${text.length}`);
  if (text.includes('\n')) pasteText(text);
  else typeFlowing(text);
}

export function sameStart(one: string, other: string) {
  let length = 0;
  const longest = Math.min(one.length, other.length);
  while (length < longest && one[length] === other[length]) length++;
  return length;
}

function keepOnClipboard(text: string, why: string) {
  writeLog(`replace skipped, ${why}`);
  if (text.trim()) clipboard.writeText(text.trim());
  return false;
}

async function replaceTyped(given: unknown) {
  if (!isMac || !keyHelper) return true;
  const { from, to, target } = replaceSchema.parse(given);
  const { pid } = appInFront();
  if (target && pid && pid !== target) return keepOnClipboard(to, 'another app is in front');
  stopWatchingField();
  if (hasFieldMoved()) return keepOnClipboard(to, 'the cursor moved to another field');
  const kept = sameStart(from, to);
  const added = to.slice(kept);
  writeLog(`replace back=${from.length - kept} add=${added.length}`);
  backspace(from.length - kept);
  if (added.includes('\n')) pasteText(added);
  else await typeFlowing(added);
  return true;
}

function typeLive(given: unknown) {
  if (!isMac || !keyHelper || hasFieldMoved()) return;
  const { back, text } = liveSchema.parse(given);
  backspace(back);
  if (text) typeNow(String(text));
}

export function listenForDictation() {
  listenForLanguage();
  ipcMain.on('log', (_event, message) => writeLog(`voice ${message}`));
  ipcMain.on('insert-text', (_event, text) => insertText(text));
  ipcMain.on('live-type', (_event, given) => typeLive(given));
  ipcMain.handle('replace-typed', (_event, given) => replaceTyped(given));
  ipcMain.handle('polish', (_event, text) => polish(text));
  ipcMain.handle('command', (_event, instruction) => runCommand(instruction));
}

export { focusedTitle } from './context.ts';
export { saveSnippet, openDictionary } from './dictionary.ts';
export { watchKeys } from './keys.ts';
export { dictationLanguage, languageChoices, pickLanguage } from './language.ts';
export { copySelection, installTypingHelper } from './typing.ts';
