import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Session } from 'electron';

const HEADER = 'x-brok-key';

function dataFolder() {
  if (process.env.BROK_DATA) return process.env.BROK_DATA;
  if (process.platform === 'darwin') return path.join(os.homedir(), 'Library/Application Support/Brok');
  return path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local/share'), 'brok');
}

function readKey() {
  try {
    return fs.readFileSync(path.join(dataFolder(), 'window.key'), 'utf8').trim();
  } catch {
    return '';
  }
}

interface Question {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  signal?: AbortSignal;
}

export const askBrok = (url: string, options: Question = {}) =>
  fetch(url, { ...options, headers: { ...options.headers, [HEADER]: readKey() } });

export function showKey(session: Pick<Session, 'webRequest'>, base: string) {
  const { host } = new URL(base);
  const isBrok = (url: string) => url.startsWith(`http://${host}/`) || url.startsWith(`ws://${host}/`);
  session.webRequest.onBeforeSendHeaders(({ url, requestHeaders }, answer) =>
    answer({ requestHeaders: isBrok(url) ? { ...requestHeaders, [HEADER]: readKey() } : requestHeaders }),
  );
}
