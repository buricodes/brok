import { align } from './align.ts';

export type WordRun = { isSame: true; text: string } | { isSame: false; gone: string; added: string };

const TOKEN = /\s+|[\p{L}\p{N}_]+(?:['’.-][\p{L}\p{N}_]+)*|[^\s\p{L}\p{N}_]/gu;
const WORD = /[\p{L}\p{N}]/u;
const WORDS = /[\p{L}\p{N}]+/gu;

const tokens = (text: string) => text.match(TOKEN) ?? [];
const plainWords = (text: string) => tokens(text.toLowerCase()).filter(token => WORD.test(token));

export function likeness(before: string, after: string) {
  const old = plainWords(before);
  const now = plainWords(after);
  if (!old.length || !now.length) return 0;
  const oldWords = new Set(old);
  const newWords = new Set(now);
  const shared = [...oldWords].filter(word => newWords.has(word)).length;
  const firstChange = old.findIndex((word, place) => word !== now[place]);
  const sharedStart = firstChange < 0 ? old.length : firstChange;
  return Math.max(shared / Math.max(oldWords.size, newWords.size), sharedStart > 2 ? 0.5 : 0);
}

interface Run {
  step: '=' | '-' | '+' | 'both';
  text: string;
}

function runsOf(before: string, after: string) {
  const runs: Run[] = [];
  for (const [step, text] of align(tokens(before), tokens(after))) {
    const last = runs.at(-1);
    if (last?.step === step) last.text += text;
    else runs.push({ step, text });
  }
  return runs;
}

function joinAcrossSingleWords(runs: Run[]) {
  runs.slice(1, -1).forEach((run, place) => {
    const isBetweenChanges = runs[place]?.step !== '=' && runs[place + 2]?.step !== '=';
    if (run.step === '=' && isBetweenChanges && (run.text.match(WORDS) ?? []).length < 2) run.step = 'both';
  });
}

export function changedWords(before: string, after: string): WordRun[] {
  const runs = runsOf(before, after);
  joinAcrossSingleWords(runs);
  const found: WordRun[] = [];
  for (const { step, text } of runs) {
    if (step === '=') {
      found.push({ isSame: true, text });
      continue;
    }
    let change = found.at(-1);
    if (!change || change.isSame) {
      change = { isSame: false, gone: '', added: '' };
      found.push(change);
    }
    if (step !== '+') change.gone += text;
    if (step !== '-') change.added += text;
  }
  return found;
}
