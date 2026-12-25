import type { BarItem, BarNews, Music } from './types.ts';

const HOLE = 88;
const LEAST_ROOM = 34;
const CLEAR = 60;

const HIDDEN_MARKS = /[\u200e\u200f\u202a-\u202e]/g;

export const plainWords = (words?: string) => (words ?? '').replace(HIDDEN_MARKS, '').trim();
export function afterComma(words?: string) {
  const plain = plainWords(words);
  const comma = plain.indexOf(',');
  if (comma < 0) return '';
  const rest = plain.slice(comma + 1).trim();
  return rest.charAt(0).toUpperCase() + rest.slice(1);
}

export const keyOf = ({ app, identifier, title }: BarItem) =>
  `${app}|${identifier ?? ''}|${identifier ? '' : (title ?? '')}`;
export const kindOf = ({ identifier }: BarItem) => (identifier ?? '').replace('com.apple.menuextra.', '');

export function signalWords(description?: string) {
  const bars = Number(/(\d) /.exec(plainWords(description))?.[1]);
  if (bars >= 3) return 'Strong signal';
  if (bars === 2) return 'Fair signal';
  return bars === 1 ? 'Weak signal' : afterComma(description);
}

export function otherWords(item: BarItem) {
  const { app, title, description } = item;
  const named = plainWords(title) || plainWords(description);
  if (kindOf(item)) return { name: named.split(',')[0], more: afterComma(named) };
  const isKeyboard = app === 'SystemUIServer' || app === 'TextInputMenuAgent';
  const name = isKeyboard ? named || 'Keyboard language' : app || named;
  return { name, more: named !== name && named.length < 60 ? named : '' };
}

export function timeLeft({ at = 0, read = 0, length = 0, state }: Music, now: number) {
  const played = at + (state === 'playing' ? (now - read) / 1000 : 0);
  const left = Math.max(0, Math.round(length - played));
  return `-${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
}
export function longTime(seconds: number) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ''}`;
}

export type Fold = 0 | 1 | 2;
export interface Room {
  width: number;
  shift: number;
  left: Fold;
  right: Fold;
}

function fit(half: number, free: number): [size: number, fold: Fold] {
  if (free >= half + 12) return [half, 0];
  return free >= HOLE + LEAST_ROOM ? [Math.min(half, free), 1] : [HOLE, 2];
}

export function roomFor(width: number, { mac, items, menus = [] }: BarNews): Room | null {
  if (!mac) return null;
  const middle = innerWidth / 2;
  const icons = [...items, ...menus].filter(({ x }) => x >= middle + CLEAR).map(({ x }) => x);
  const ends = menus.filter(({ x }) => x < middle - CLEAR).map(({ x, w }) => x + w);
  const [leftSize, left] = fit(width / 2, middle - Math.max(0, ...ends) - 4);
  const [rightSize, right] = fit(width / 2, Math.min(...icons) - middle - 5);
  if (!left && !right) return null;
  return {
    width: Math.round(leftSize + rightSize),
    shift: Math.round(rightSize - leftSize) / 2,
    left,
    right,
  };
}
