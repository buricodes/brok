import { execFile } from 'node:child_process';
import { keyHelper } from '../native/index.ts';
import type { TypingContext } from '../native/types.ts';

const LIST_APPS = '/usr/bin/lsappinfo';

export interface DictationContext extends TypingContext {
  app: string;
}

let context: DictationContext = { app: '' };

export const dictationContext = () => context;

export function focusedTitle() {
  try {
    return keyHelper?.focusContext()?.title || '';
  } catch {
    return '';
  }
}

const listApps = (given: string[]) =>
  new Promise<string>(resolve =>
    execFile(LIST_APPS, given, (error, output) => resolve(error ? '' : output || '')),
  );

async function findAppName() {
  const id = (await listApps(['front'])).trim();
  return id ? /="([^"]*)"/.exec(await listApps(['info', '-only', 'name', id]))?.[1] || '' : '';
}

export function captureContext() {
  const captured: DictationContext = { app: '' };
  context = captured;
  try {
    Object.assign(captured, keyHelper?.focusContext());
  } catch {}
  findAppName().then(name => {
    captured.app = name;
  });
  return captured;
}
