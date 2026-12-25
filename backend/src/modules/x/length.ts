const LINK_LENGTH = 23;
const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;

const isLight = (code: number) =>
  code <= 4351 ||
  (code >= 8192 && code <= 8205) ||
  (code >= 8208 && code <= 8223) ||
  (code >= 8242 && code <= 8247);

export const NORMAL_LIMIT = 280;
export const PREMIUM_LIMIT = 25_000;

export function postLength(text: unknown) {
  let total = 0;
  const withoutLinks = String(text || '')
    .normalize('NFC')
    .replace(/\bhttps?:\/\/[^\s]+/gi, () => {
      total += LINK_LENGTH;
      return '';
    });
  for (const { segment } of graphemes.segment(withoutLinks)) {
    if (EMOJI.test(segment)) total += 2;
    else for (const character of segment) total += isLight(character.codePointAt(0)!) ? 1 : 2;
  }
  return total;
}
