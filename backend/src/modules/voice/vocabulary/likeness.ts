const LOOSE_SHARE = 0.6;
const CLOSE_SHARE = 0.45;

export const splitWords = (text: unknown) =>
  String(text || '')
    .split(/\s+/)
    .map(word => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter(Boolean);

function distance(from: string, to: string) {
  let previous = Array.from({ length: to.length + 1 }, (_, i) => i);
  for (let row = 1; row <= from.length; row++) {
    const current = [row];
    for (let column = 1; column <= to.length; column++) {
      const change = from[row - 1] === to[column - 1] ? 0 : 1;
      current[column] = Math.min(
        previous[column]! + 1,
        current[column - 1]! + 1,
        previous[column - 1]! + change,
      );
    }
    previous = current;
  }
  return previous[to.length]!;
}

const lettersApart = (one: string, other: string) => distance(one.toLowerCase(), other.toLowerCase());
const longerLength = (one: string, other: string) => Math.max(one.length, other.length);

export const isLooselyAlike = (one: string, other: string) =>
  lettersApart(one, other) <= Math.ceil(longerLength(one, other) * LOOSE_SHARE);

export const isCloselyAlike = (one: string, other: string) =>
  lettersApart(one, other) <= Math.max(1, Math.floor(longerLength(one, other) * CLOSE_SHARE));

export const soundOf = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z]/g, '')
    .replace(/ph/g, 'f')
    .replace(/ck|q|c/g, 'k')
    .replace(/z/g, 's')
    .replace(/(.)\1+/g, '$1')
    .replace(/(?!^)[aeiouyhw]/g, '');
