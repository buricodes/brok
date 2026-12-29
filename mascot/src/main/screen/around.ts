import { screen } from 'electron';
import { lastOtherApp, userApp } from '../focus/lastApp.ts';
import { OFF_LIMITS } from '../hands/limits.ts';
import { restedAt } from '../macWork/resting.ts';
import { askMac, askMacLater } from '../native/index.ts';
import type { Around, Chosen } from './choose.ts';

async function hasSelection(pid?: number) {
  if (!pid) return false;
  const field = await askMacLater('focused', { pid }).catch(() => null);
  return !!field?.selected?.trim();
}

export async function lookAround(): Promise<Around> {
  const front = userApp() || lastOtherApp();
  const mayRead = front && !OFF_LIMITS.has(front.bundleId);
  const [seen, isSelected] = await Promise.all([
    askMacLater('screens').catch(() => ({})),
    hasSelection(mayRead ? front.pid : undefined),
  ]);
  return {
    displays: screen.getAllDisplays(),
    seen,
    running: askMac('running'),
    frontPid: front?.pid,
    hasSelection: isSelected,
    rested: restedAt(),
    mouse: screen.getCursorScreenPoint(),
  };
}

export function showsPasswords({ seen, running }: Around, { display, window }: Chosen) {
  const secret = new Set(running.filter(({ bundleId }) => OFF_LIMITS.has(bundleId)).map(({ pid }) => pid));
  if (window) return secret.has(window.pid);
  const here = seen.screens?.find(({ id }) => id === display.id);
  return !!here?.windows?.some(({ pid }) => secret.has(pid));
}
