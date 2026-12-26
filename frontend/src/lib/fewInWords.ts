const SMALL = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];

export const inWords = (count: number) => SMALL[count] ?? count.toLocaleString('en-GB');
export const startOfSentence = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

export function allOf(count: number) {
  if (count === 1) return 'it';
  return count === 2 ? 'both' : `all ${inWords(count)}`;
}
