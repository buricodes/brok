import fs from 'node:fs';
import { commonWords } from './commonWords.ts';

const WORD_LISTS = [
  '/usr/share/dict/words',
  '/usr/share/dict/british-english',
  '/usr/share/dict/american-english',
];
export const ALWAYS_CAPITAL = new Set(
  "UK US OK AI API URL PDF PNG JPG CSS HTML JSON MCP CLI UI IST AM PM Mon Tue Wed Thu Fri Sat Sun Jan Feb Mar Apr Jun Jul Aug Sep Sept Oct Nov Dec January February March April May June July August September October November December Monday Tuesday Wednesday Thursday Friday Saturday Sunday GB MB KB TB PR PRs CEO README Downloads Startups Watchlist Library I'm I've I'll I'd".split(
    ' ',
  ),
);

let ordinaryWords: Set<string> | null = null;

function loadOrdinaryWords() {
  const file = WORD_LISTS.find(list => fs.existsSync(list));
  if (!file) return commonWords();
  const words = fs.readFileSync(file, 'utf8').split('\n');
  return new Set(words.filter(word => word === word.toLowerCase()));
}

const possibleStems = (word: string) => [
  word,
  word.replace(/'s$/, ''),
  word.replace(/s$/, ''),
  word.replace(/es$/, ''),
  word.replace(/ies$/, 'y'),
  word.replace(/e?d$/, ''),
  word.replace(/d$/, ''),
  word.replace(/ing$/, ''),
  word.replace(/ing$/, 'e'),
];

export function isOrdinary(word: string) {
  ordinaryWords ??= loadOrdinaryWords();
  const known = ordinaryWords;
  return possibleStems(word.toLowerCase()).some(stem => known.has(stem));
}
