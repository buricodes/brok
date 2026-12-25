import { align } from './align.ts';
import { changedWords, likeness, type WordRun } from './changedWords.ts';

export type LineChange = 'same' | 'added' | 'gone' | 'edited';
export interface ComparedLine {
  change: LineChange;
  text: string;
  words?: WordRun[];
}

const LOOK_AHEAD = 40;
const LIKE_ENOUGH = 0.4;
const LIKE_ENOUGH_IN_PAIRS = 0.15;

export const linesOf = (text: string) => text.split('\n').map(line => line.trimEnd());

export function compareText(before: string, after: string): ComparedLine[] {
  const found: ComparedLine[] = [];
  let gone: string[] = [];
  let added: string[] = [];
  const settle = () => {
    found.push(...pairUp(gone, added));
    gone = [];
    added = [];
  };
  for (const [step, text] of align(linesOf(before), linesOf(after))) {
    if (step === '-') gone.push(text);
    else if (step === '+') added.push(text);
    else {
      settle();
      found.push({ change: 'same', text });
    }
  }
  settle();
  return found.filter(({ change, text }) => change === 'same' || change === 'edited' || text.trim());
}

function pairUp(gone: string[], added: string[]) {
  const found: ComparedLine[] = [];
  const least = gone.length === added.length ? LIKE_ENOUGH_IN_PAIRS : LIKE_ENOUGH;
  let next = 0;
  const takeOut = (end: number) =>
    found.push(...gone.slice(next, end).map(text => ({ change: 'gone' as const, text })));
  for (const text of added) {
    const twin = text.trim() ? mostAlike(gone, next, text, least) : -1;
    const before = gone[twin];
    if (before === undefined) {
      found.push({ change: 'added', text });
      continue;
    }
    takeOut(twin);
    found.push({ change: 'edited', text, words: changedWords(before, text) });
    next = twin + 1;
  }
  takeOut(gone.length);
  return found;
}

function mostAlike(gone: string[], from: number, text: string, least: number) {
  let best = -1;
  let most = least;
  gone.slice(from, from + LOOK_AHEAD).forEach((line, place) => {
    const alike = likeness(line, text);
    if (alike <= most) return;
    most = alike;
    best = from + place;
  });
  return best;
}
