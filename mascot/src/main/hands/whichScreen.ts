import { screen } from 'electron';
import type { Display } from 'electron';
import { inRow } from '../screen/choose.ts';

export type ScreenName = 'macbook' | 'left' | 'middle' | 'right' | 'free';

const SCREEN = '(?:screen|monitor|display)s?\\b';
const NAMES: [ScreenName, RegExp][] = [
  [
    'macbook',
    new RegExp(`\\b(?:macbook|mac book|laptop|retina|built.?in)(?:['’]s)?(?: \\w+)? ${SCREEN}`, 'i'),
  ],
  ['left', new RegExp(`\\bleft(?:.hand)? ${SCREEN}`, 'i')],
  ['right', new RegExp(`\\bright(?:.hand)? ${SCREEN}`, 'i')],
  ['middle', new RegExp(`\\b(?:middle|centre|center) ${SCREEN}`, 'i')],
  [
    'free',
    new RegExp(
      `\\b(?:free|empty|spare|unused|other|another) ${SCREEN}|\\b${SCREEN} (?:that|which)(?:'s| is) free\\b`,
      'i',
    ),
  ],
];
const NOT_THERE = /\b(?:not|don['’]?t|never|except|leave|off|away from)\b[^.,;]{0,30}$/i;

export function screenNamed(words: string): ScreenName | null {
  const found = NAMES.flatMap(([name, pattern]) => {
    const match = pattern.exec(words);
    return match && !NOT_THERE.test(words.slice(0, match.index)) ? [{ name, at: match.index }] : [];
  });
  return found.sort((one, other) => one.at - other.at)[0]?.name ?? null;
}

export function displayCalled(name: Exclude<ScreenName, 'free'>): Display | undefined {
  const row = inRow(screen.getAllDisplays());
  if (name === 'macbook') return row.find(display => display.internal);
  if (row.length < 2) return row[0];
  if (name === 'left') return row[0];
  return name === 'right' ? row.at(-1) : row[Math.floor((row.length - 1) / 2)];
}
