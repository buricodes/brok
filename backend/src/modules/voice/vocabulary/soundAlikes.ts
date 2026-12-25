import { isCloselyAlike, soundOf, splitWords } from './likeness.ts';
import { isOrdinary } from './ordinaryWords.ts';

const LEAST_SOUNDS = 2;
const SHORT_TERM = 4;
const MOST_HINTS = 12;

const isPair = (heard: string) => heard.includes(' ');
const isPlainWord = (heard: string) => !isPair(heard) && heard === heard.toLowerCase() && isOrdinary(heard);
const isOddShortWord = (heard: string) => !isPair(heard) && heard.length > 2 && !isOrdinary(heard);

function termsLike(heard: string, terms: string[]) {
  const sound = soundOf(heard);
  if (!sound) return [];
  const hasFewSounds = sound.length < LEAST_SOUNDS;
  if (hasFewSounds && !isOddShortWord(heard)) return [];
  const joined = heard.replace(/\s/g, '');
  const isNear = (term: string) => (hasFewSounds ? term.length <= SHORT_TERM : isCloselyAlike(joined, term));
  return terms.filter(term => isNear(term) && soundOf(term) === sound);
}

export function soundAlikes(text: unknown, terms: string[]) {
  const words = splitWords(text);
  const pairs = words.slice(1).map((word, i) => `${words[i]} ${word}`);
  const known = new Set(terms.map(term => term.toLowerCase()));
  const hasKnownWord = (heard: string) => heard.split(' ').some(word => known.has(word.toLowerCase()));
  const hints: string[] = [];
  for (const heard of new Set([...words, ...pairs])) {
    if (isPlainWord(heard) || hasKnownWord(heard)) continue;
    for (const term of termsLike(heard, terms)) hints.push(`${heard} = ${term}`);
  }
  return hints.slice(0, MOST_HINTS);
}
