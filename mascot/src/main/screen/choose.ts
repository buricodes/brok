import type { Display, Point } from 'electron';
import type { Frame, MacApp, SeenScreens, SeenWindow } from '../native/types.ts';

export interface Wanted {
  place?: string | null;
  app?: string | null;
}
export interface Around {
  displays: Display[];
  seen: SeenScreens;
  running: MacApp[];
  frontPid?: number;
  hasSelection: boolean;
  rested: Point | null;
  mouse: Point;
}
export interface Chosen {
  display: Display;
  window?: SeenWindow & { frame: Frame };
  why: 'named' | 'selected' | 'mouse' | 'front';
}

type Shown = SeenWindow & { frame: Frame };
const holds = ({ x, y, w, h }: Frame, at: Point) => at.x >= x && at.x < x + w && at.y >= y && at.y < y + h;
const middleOf = ({ x, y, w, h }: Frame) => ({ x: x + w / 2, y: y + h / 2 });
const areaOf = ({ bounds: { x, y, width, height } }: Display): Frame => ({ x, y, w: width, h: height });

const windowsIn = ({ screens = [] }: SeenScreens) =>
  screens.flatMap(({ windows = [] }) => windows).filter((window): window is Shown => !!window.frame);

const displayAt = (displays: Display[], at: Point) => displays.find(display => holds(areaOf(display), at));

export const inRow = (displays: Display[]) =>
  [...displays].sort((one, other) => one.bounds.x - other.bounds.x || one.bounds.y - other.bounds.y);

function sideOf(displays: Display[], display: Display) {
  const row = inRow(displays);
  const at = row.findIndex(({ id }) => id === display.id);
  if (at === 0) return 'the left screen';
  return at === row.length - 1 ? 'the right screen' : 'the middle screen';
}

export function placeOf(displays: Display[], display: Display) {
  if (displays.length < 2) return 'the screen';
  const side = sideOf(displays, display);
  return display.internal ? `${side}, which is the MacBook's own screen` : side;
}

function displayNamed(displays: Display[], place: string) {
  const row = inRow(displays);
  if (place === 'left') return row[0];
  if (place === 'right') return row.at(-1);
  return place === 'middle' ? row[Math.floor((row.length - 1) / 2)] : undefined;
}

function appNamed({ running }: Around, windows: Shown[], app: string) {
  const wanted = app.trim().toLowerCase();
  const isIt = (name = '') => name.toLowerCase().includes(wanted);
  const pids = new Set(running.filter(({ name }) => isIt(name)).map(({ pid }) => pid));
  return windows.find(({ pid }) => pids.has(pid)) || windows.find(({ title }) => isIt(title));
}

function onWindow({ displays }: Around, window: Shown | undefined, why: Chosen['why']): Chosen | null {
  const display = window && displayAt(displays, middleOf(window.frame));
  return display ? { display, window, why } : null;
}

export function choose(around: Around, { place, app }: Wanted): Chosen | null {
  const { displays, seen, frontPid, hasSelection, rested, mouse } = around;
  const windows = windowsIn(seen);
  if (app) return onWindow(around, appNamed(around, windows, app), 'named');
  if (place) {
    const display = displayNamed(displays, place);
    return display ? { display, why: 'named' } : null;
  }
  const front = onWindow(
    around,
    windows.find(({ pid }) => pid === frontPid),
    'front',
  );
  if (hasSelection && front) return { ...front, why: 'selected' };
  const pointedAt = rested && windows.find(({ frame }) => holds(frame, rested));
  if (pointedAt) return onWindow(around, pointedAt, 'mouse');
  if (front && !rested) return front;
  const display = displayAt(displays, rested || mouse) || displays[0];
  return display ? { display, why: 'mouse' } : null;
}
