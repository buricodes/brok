import { clipboard } from 'electron';
import { keepClipboard } from '../hands/index.ts';
import { wait } from '../lib/wait.ts';
import { askMacLater, keyHelper } from '../native/index.ts';
import type { Frame, Selection } from '../native/types.ts';
import type { FrontApp } from '../send/index.ts';

const COPIED_AFTER_MS = 180;
const FINDER = 'com.apple.finder';
const COPY_TO_KNOW = /code|cursor|windsurf|sublime|\bzed\b|jetbrains/i;
const DOCS = /google (docs|sheets|slides)/i;
const TERMINAL = /terminal|iterm|ghostty|warp|kitty|alacritty|wezterm/i;

export interface Chosen {
  text: string;
  isSecure?: boolean;
  isEditable?: boolean | null;
  box?: Frame;
  by?: 'ax' | 'copy';
}

async function copyChosen() {
  const restore = keepClipboard();
  const mark = `\u2063brok${Date.now()}`;
  clipboard.writeText(mark);
  try {
    keyHelper?.pressCmdC();
  } catch {}
  await wait(COPIED_AFTER_MS);
  const copied = clipboard.readText();
  restore();
  const isWholeLine = /^[^\n]*\n$/.test(copied);
  return copied === mark || isWholeLine ? '' : copied;
}

const mustCopy = (app: FrontApp, title: string, { known, role }: Selection) =>
  app.bundleId !== FINDER &&
  (!known || role === 'AXWebArea' || COPY_TO_KNOW.test(app.name ?? '') || DOCS.test(title));

export async function readChosen(app: FrontApp, title: string): Promise<Chosen> {
  const selection = await askMacLater('selection', { pid: app.pid }).catch((): Selection => ({
    known: false,
  }));
  const { known, secure, text, editable, box } = selection;
  if (secure) return { isSecure: true, text: '' };
  const isTerminal = TERMINAL.test(app.name ?? '');
  if (text) return { text, isEditable: !!editable && !isTerminal, box, by: 'ax' };
  const copied = mustCopy(app, title, selection) ? await copyChosen() : '';
  return { text: copied, isEditable: !isTerminal && (known ? editable : null), by: 'copy' };
}

export function readAgain({ by }: Chosen, app: FrontApp) {
  if (by !== 'ax') return copyChosen();
  return askMacLater('selection', { pid: app.pid })
    .then(({ text }) => text || '')
    .catch(() => '');
}
