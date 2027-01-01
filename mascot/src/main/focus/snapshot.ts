import type { ServerResponse } from 'node:http';
import { OFF_LIMITS } from '../hands/limits.ts';
import { runAppleScript } from '../lib/appleScript.ts';
import { messageOf } from '../lib/log.ts';
import { askMac } from '../native/index.ts';
import type { FocusedWindow } from '../native/types.ts';
import { answerJson } from '../lib/http.ts';
import { isChromium, lastOtherApp, userApp } from './lastApp.ts';
import type { SeenApp } from './lastApp.ts';

const MOST_CHARACTERS = 200_000;
const USUAL_CHARACTERS = 60_000;

const PAGE_IN_SAFARI = '(URL of front document) & linefeed & (name of front document)';
const PAGE_IN_CHROMIUM =
  '(URL of active tab of front window) & linefeed & (title of active tab of front window)';
const LINE_IN = new Map([
  ['com.apple.Terminal', 'tty of selected tab of front window'],
  ['com.googlecode.iterm2', 'tty of current session of current window'],
]);

interface Asked {
  text: boolean;
  maxChars: number;
  pid: number;
  mine: boolean;
}

const askApp = (bundleId: string, question: string) =>
  runAppleScript(`tell application id "${bundleId}" to return ${question}`);

function findRunning(pid: number): SeenApp | null {
  try {
    const app = askMac('running').find(running => running.pid === pid);
    return app ? { ...app, at: Date.now() } : null;
  } catch {
    return null;
  }
}

async function pageIn(bundleId: string, question: string) {
  const answer = await askApp(bundleId, question);
  if (!answer) return {};
  const [url, ...title] = answer.split('\n');
  return { url, tabTitle: title.join('\n') };
}

async function detailsOf(bundleId: string) {
  if (isChromium(bundleId)) return pageIn(bundleId, PAGE_IN_CHROMIUM);
  if (bundleId === 'com.apple.Safari') return pageIn(bundleId, PAGE_IN_SAFARI);
  const line = LINE_IN.get(bundleId);
  return line ? { tty: await askApp(bundleId, line) } : {};
}

function readWindow(pid: number, { text, maxChars, mine }: Asked): FocusedWindow {
  try {
    return askMac('focus', { pid, text, maxChars, mine });
  } catch {
    return {};
  }
}

async function focusSnapshot(asked: Asked) {
  const front = userApp();
  const target = asked.pid ? findRunning(asked.pid) : front || lastOtherApp();
  if (!target) return { none: true };
  const { name: app, bundleId, pid, at: seenAt } = target;
  if (OFF_LIMITS.has(bundleId)) return { app, bundleId, offLimits: true };
  const { error, ...window } = readWindow(pid, asked);
  const problem = error === 'accessibility' ? { needsAccessibility: true } : error ? { error } : {};
  const details = asked.mine ? {} : await detailsOf(bundleId);
  return { app, bundleId, pid, inFront: !!front, seenAt, ...window, ...details, ...problem };
}

export async function serveFocus({ searchParams }: URL, _request: unknown, response: ServerResponse) {
  const snapshot = await focusSnapshot({
    text: searchParams.get('text') === '1',
    maxChars: Math.min(MOST_CHARACTERS, Number(searchParams.get('max')) || USUAL_CHARACTERS),
    pid: Number(searchParams.get('pid')) || 0,
    mine: searchParams.get('mine') === '1',
  }).catch(error => ({ error: messageOf(error) }));
  answerJson(response, snapshot);
}
