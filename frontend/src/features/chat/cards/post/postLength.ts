import type { PostItem } from '@shared/postCard.ts';

const LINK_LENGTH = 23;
const NORMAL_LIMIT = 280;
const LONG_LIMIT = 25_000;
const SHOW_LEFT_FROM = 60;
const LINK = /\bhttps?:\/\/[^\s]+/gi;
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
const LIGHT: [from: number, to: number][] = [
  [0, 4351],
  [8192, 8205],
  [8208, 8223],
  [8242, 8247],
];
const letters = new Intl.Segmenter('en', { granularity: 'grapheme' });

const weightOf = (character: string) => {
  const code = character.codePointAt(0) ?? 0;
  return LIGHT.some(([from, to]) => code >= from && code <= to) ? 1 : 2;
};

export function postLength(text: string) {
  let total = 0;
  const withoutLinks = text.normalize('NFC').replace(LINK, () => {
    total += LINK_LENGTH;
    return '';
  });
  for (const { segment } of letters.segment(withoutLinks)) {
    if (EMOJI.test(segment)) total += 2;
    else for (const character of segment) total += weightOf(character);
  }
  return total;
}

const lettersLeft = (text: string, writesLong?: boolean) =>
  (writesLong ? LONG_LIMIT : NORMAL_LIMIT) - postLength(text);

export const isTooLong = (text: string, writesLong?: boolean) => lettersLeft(text, writesLong) < 0;

export function lengthNote(text: string, writesLong?: boolean) {
  const left = lettersLeft(text, writesLong);
  if (left < 0) return `${-left} too many`;
  return left <= SHOW_LEFT_FROM ? `${left} left` : '';
}

export const excessOf = ({ posts }: PostItem, writesLong?: boolean) =>
  posts.reduce((sum, { text }) => sum + Math.max(0, -lettersLeft(text, writesLong)), 0);
