import { canRewrite, isUsableTerm, read, write } from './dictionary.ts';
import { isLooselyAlike, splitWords } from './likeness.ts';
import { isOrdinary } from './ordinaryWords.ts';
import { forgetTerms } from './terms.ts';

const MOST_LEARNED = 80;
const MOST_LENGTH_CHANGE = 3;
const MOST_PLACES_MOVED = 2;
const SHORTEST_WORD = 3;

const lowercaseSet = (words: string[]) => new Set(words.map(word => word.toLowerCase()));
const isWorthLearning = (word: string) =>
  word.length >= SHORTEST_WORD && !isOrdinary(word) && /\p{L}/u.test(word);

export function corrections(heard: unknown, sent: unknown) {
  const before = splitWords(heard);
  const after = splitWords(sent);
  if (!before.length || Math.abs(before.length - after.length) > MOST_LENGTH_CHANGE) return [];
  const wordsBefore = lowercaseSet(before);
  const wordsAfter = lowercaseSet(after);
  const dropped = before.filter(word => !wordsAfter.has(word.toLowerCase()));
  const replacesDropped = (word: string, place: number) =>
    dropped.some(
      old => Math.abs(before.indexOf(old) - place) <= MOST_PLACES_MOVED && isLooselyAlike(old, word),
    );
  return after.filter(
    (word, place) =>
      !wordsBefore.has(word.toLowerCase()) && isWorthLearning(word) && replacesDropped(word, place),
  );
}

export function learn(heard: unknown, sent: unknown) {
  const found = corrections(heard, sent).filter(isUsableTerm);
  if (!found.length || !canRewrite()) return [];
  const dictionary = read();
  const known = lowercaseSet([...dictionary.words, ...dictionary.learned]);
  const fresh = found.filter(word => !known.has(word.toLowerCase()));
  if (!fresh.length) return [];
  dictionary.learned = [...dictionary.learned, ...fresh].slice(-MOST_LEARNED);
  write(dictionary);
  forgetTerms();
  return fresh;
}
