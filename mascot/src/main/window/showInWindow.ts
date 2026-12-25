import type { BrowserWindow } from 'electron';
import { z } from 'zod';
import { asText } from '../lib/read.ts';
import { openMain } from './mainWindow.ts';

const targetSchema = z.object({ bot: asText, takeover: asText, page: asText, item: asText, view: asText });
type Target = z.output<typeof targetSchema>;

const quoted = (value: string) => JSON.stringify(value).replace(/\u2028|\u2029/g, ' ');

export function runInWindow({ webContents }: BrowserWindow, call: string) {
  const code = `(async () => { for (let i = 0; i < 80 && !window.brokReady; i++) await new Promise(r => setTimeout(r, 100)); await ${call}; })()`;
  const run = () => {
    webContents.executeJavaScript(code).catch(() => {});
  };
  if (!webContents.getURL() || webContents.isLoading()) webContents.once('did-finish-load', run);
  else run();
}

export function callFor({ bot, takeover, page, item, view }: Target) {
  if (page) return `openPage(${quoted(page)}, { item: ${quoted(item)}, view: ${quoted(view)} })`;
  if (takeover) {
    const id = quoted(bot || takeover);
    return `openAgent(${id}).then(() => openTakeover(${id}))`;
  }
  return `openAgent(${quoted(bot)})`;
}

export function showInWindow(given: unknown) {
  const window = openMain();
  const target = targetSchema.safeParse(given);
  if (target.success) runInWindow(window, callFor(target.data));
}

export const openSharedBot = (content: string) =>
  runInWindow(openMain(), `BrokShare.openText(${quoted(content)})`);
