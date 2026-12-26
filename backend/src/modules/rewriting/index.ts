import * as Config from '../../config/config.ts';
import { quick } from '../engine/judge.ts';
import { haiku } from '../memory/index.ts';

const MOST_TOKENS = 4000;
const WAIT_MS = 30_000;
const FAILED = 'Brok could not rewrite it just now. Your words are as they were.';
const FACTS = /https?:\/\/\S+|[^\s@<>]+@[^\s@<>]+|\d+/g;
const LAST_MARKS = /[.,;:!?)\]]+$/;

const factsIn = (text: string) =>
  new Set((text.match(FACTS) ?? []).map(fact => fact.replace(LAST_MARKS, '')));

function isInvented(written: string, original: string) {
  const known = factsIn(original);
  return [...factsIn(written)].some(fact => !known.has(fact));
}

const ask = (rules: string, words: string) =>
  Config.mode() === 'api'
    ? haiku(rules, words, { max: MOST_TOKENS, ms: WAIT_MS })
    : quick(`${rules}\n\n${words}`, WAIT_MS);

export async function rewrite(text: string, rules: string) {
  const said = await ask(rules, `<text>${text}</text>`).catch(() => '');
  const written = /<text>([\s\S]*)<\/text>/.exec(said)?.[1]?.trim();
  if (!written || isInvented(written, text)) throw new Error(FAILED);
  return written;
}
