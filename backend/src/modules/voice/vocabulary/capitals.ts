import { isOrdinary } from './ordinaryWords.ts';

const LOOKS_LIKE_PATH = /[/\\_@]|[\p{L}\p{N}]\.[\p{L}\p{N}]/u;
const ENDS_MID_SENTENCE = /[\p{L}\p{N},;)'"’-]\s*$/u;

const isAbbreviationOrBrand = (word: string) => /^\p{Lu}{2,}|\p{Ll}\p{Lu}/u.test(word);
const lowerWord = (word: string) => (isAbbreviationOrBrand(word) ? word : word.toLowerCase());
const lowerToken = (token: string) =>
  LOOKS_LIKE_PATH.test(token) ? token : token.replace(/\p{Lu}[\p{L}\p{N}'’]*/gu, lowerWord);

export function relax(text: string, keep: string[] = []): string {
  const [untouched, ...others] = keep.filter(phrase => phrase && String(text).includes(phrase));
  if (untouched)
    return String(text)
      .split(untouched)
      .map(part => relax(part, others))
      .join(untouched);
  return String(text || '')
    .replace(/\S+/g, lowerToken)
    .replace(/(^|[^.])\.$/, '$1');
}

export function calmStart(text: string, before: unknown, names: string[] = []) {
  if (!ENDS_MID_SENTENCE.test(String(before || ''))) return text;
  const first = String(text || '').match(/^\p{Lu}\p{Ll}+/u)?.[0];
  if (!first || !isOrdinary(first) || names.some(name => name.split(' ')[0] === first)) return text;
  return text[0]!.toLowerCase() + text.slice(1);
}
