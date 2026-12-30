import { controlNamedIn, isGentle, shortCommandIn } from '../../../../../shared/shortCommands.ts';
import type { ShortCommand } from '../../../../../shared/shortCommands.ts';
import * as MacGuard from '../../guard.ts';
import { askHands } from '../../hands.ts';
import type { Screen, Step } from '../../types.ts';
import { currentJob } from '../current.ts';
import { freshJob, keepLastJobFresh } from '../lastJob.ts';
import { findControl, findNamed } from './findControl.ts';

const SHARE_OF_WINDOW = 0.75;
const GENTLE_SHARE = 0.25;
const MORE_WITHIN_MS = 15_000;
const USUAL_SCROLL = 600;
const PATIENCE_MS = 0;
const ACT_MS = 5000;
const BROWSER =
  /safari|chrom|brave|edgemac|firefox|thebrowser|vivaldi|opera|zen-browser|kagimacos|duckduckgo/i;
const KEYS: Partial<Record<ShortCommand, string>> = {
  top: 'home',
  bottom: 'end',
  newTab: 'cmd+t',
  nextTab: 'ctrl+tab',
  previousTab: 'ctrl+shift+tab',
  reopenTab: 'cmd+shift+t',
  zoomIn: 'cmd+=',
  zoomOut: 'cmd+-',
  zoomReset: 'cmd+0',
};
const WORKS_ANYWHERE = new Set<ShortCommand>(['top', 'bottom']);

type Way = 'down' | 'up';
let lastScroll: { way: Way; at: number } | null = null;

let running: Promise<boolean> | null = null;

export const whenShortIsOver = async () => void (await running);

function scrollBy(command: Way, { window }: Screen, share: number): Step {
  const dy = Math.round(window ? window.h * share : USUAL_SCROLL * (share / SHARE_OF_WINDOW));
  return {
    kind: 'scroll',
    dy: command === 'down' ? dy : -dy,
    x: Math.round(window ? window.x + window.w * 0.55 : USUAL_SCROLL),
    y: Math.round(window ? window.y + window.h * 0.6 : USUAL_SCROLL),
  };
}

const recentWay = () => (lastScroll && Date.now() - lastScroll.at < MORE_WITHIN_MS ? lastScroll.way : null);

function wayOf(command: ShortCommand): Way | null {
  if (command === 'more') return recentWay();
  return command === 'down' || command === 'up' ? command : null;
}

function stepFor(said: string, screen: Screen): Step | null {
  const command = shortCommandIn(said);
  if (!command) return pressNamed(said, screen);
  const way = wayOf(command);
  if (way) return scrollBy(way, screen, isGentle(said) ? GENTLE_SHARE : SHARE_OF_WINDOW);
  const keys = KEYS[command];
  if (keys)
    return WORKS_ANYWHERE.has(command) || BROWSER.test(screen.bundleId || '') ? { kind: 'key', keys } : null;
  const control = findControl(command, screen);
  return control && { ...control, kind: 'press' };
}

function pressNamed(said: string, screen: Screen): Step | null {
  const name = controlNamedIn(said);
  const control = name && findNamed(name, screen);
  return control ? { ...control, kind: 'press' } : null;
}

function noteScroll({ kind, dy = 0 }: Step) {
  if (kind === 'scroll') lastScroll = { way: dy > 0 ? 'down' : 'up', at: Date.now() };
}

async function carryOut(said: string) {
  const lastApp = freshJob()?.app || '';
  const began = await askHands('begin', { speed: 'fast', goal: said, lastApp, isFollowUp: true });
  if (began.error) return false;
  if (lastApp && began.ownWindowApp === lastApp)
    await askHands('act', { kind: 'open', target: 'own window' }, ACT_MS);
  const screen = await askHands('see', { patienceMs: PATIENCE_MS });
  if (screen.error || screen.offLimits || !screen.pid) return false;
  const step = stepFor(said, screen);
  if (!step) return false;
  const live = await askHands('live', { n: step.n });
  if (live.app?.pid !== screen.pid || MacGuard.check(step, live).verdict !== 'ok') return false;
  const answer = await askHands('act', { ...step, pid: screen.pid, agreed: [] }, ACT_MS);
  const isDone = !!answer.cut || (!answer.error && !answer.stopped && !answer.covered);
  if (isDone) noteScroll(step);
  return isDone;
}

async function run(said: string) {
  let isDone = false;
  try {
    isDone = await carryOut(said);
  } catch {
    isDone = false;
  } finally {
    await askHands('end', { done: isDone }).catch(() => {});
  }
  if (isDone) keepLastJobFresh();
  return isDone;
}

export async function runShort(said: unknown) {
  const words = String(said || '');
  const isShort = !!shortCommandIn(words) || !!controlNamedIn(words);
  if (!isShort || running || currentJob() || process.platform !== 'darwin') return false;
  running = run(words);
  try {
    return await running;
  } finally {
    running = null;
  }
}
