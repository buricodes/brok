import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { clipboard } from 'electron';
import { keepClipboard } from '../hands/index.ts';
import { inAppFolder } from '../lib/appFolder.ts';
import { messageOf, writeLog } from '../lib/log.ts';
import { wait } from '../lib/wait.ts';
import { keyHelper } from '../native/index.ts';

const HELPER_FOLDER = path.join(os.homedir(), 'Brok', 'bin');
const TYPING_HELPER = path.join(HELPER_FOLDER, 'flow-insert');
const BACKSPACES_AT_ONCE = 2000;
const COPIED_AFTER_MS = 180;

export function installTypingHelper() {
  try {
    fs.mkdirSync(HELPER_FOLDER, { recursive: true });
    fs.copyFileSync(inAppFolder('flow-insert'), TYPING_HELPER);
    fs.chmodSync(TYPING_HELPER, 0o755);
  } catch {}
}

export function pasteText(text: string) {
  const before = clipboard.readText();
  clipboard.writeText(text);
  setTimeout(() => {
    try {
      keyHelper?.pressCmdV();
    } catch (error) {
      writeLog(`pressCmdV error: ${messageOf(error)}`);
    }
    setTimeout(() => {
      if (clipboard.readText() === text) clipboard.writeText(before);
    }, 300);
  }, 20);
}

export async function typeFlowing(text: string) {
  const pieces = text.match(/\S+\s*|\s+/g) || [];
  for (const [index, piece] of pieces.entries()) {
    typeNow(piece);
    await wait(Math.max(9, 30 - index * 3));
  }
}

export function typeNow(text: string) {
  try {
    if (text) keyHelper?.typeText(text);
  } catch {}
}

export function backspace(count: number) {
  for (let left = count; left > 0; left -= BACKSPACES_AT_ONCE) {
    try {
      keyHelper?.backspace(Math.min(left, BACKSPACES_AT_ONCE));
    } catch {}
  }
}

export function typeWithHelper(text: string) {
  const typing = spawn(TYPING_HELPER, [], { stdio: ['pipe', 'ignore', 'ignore'] });
  typing.on('error', () => {});
  typing.stdin.write(text);
  typing.stdin.end();
}

export async function copySelection() {
  const restore = keepClipboard();
  const mark = `\u2063brok${Date.now()}`;
  clipboard.writeText(mark);
  try {
    keyHelper?.pressCmdC();
  } catch {}
  await wait(COPIED_AFTER_MS);
  const copied = clipboard.readText();
  restore();
  return copied === mark ? '' : copied;
}
