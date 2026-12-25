export const tidyWords = (words: string) =>
  words
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.!?;:])/g, '$1')
    .trim();

const KEEPS_CAPITALS = /^\p{Lu}{2,}|\p{Ll}\p{Lu}/u;

export const relaxWords = (words: string) =>
  words
    .replace(/\p{Lu}[\p{L}\p{N}'’]*/gu, word => (KEEPS_CAPITALS.test(word) ? word : word.toLowerCase()))
    .replace(/(^|[^.])\.$/, '$1');
