import type { DeckLook, SlideContent, SlideTable } from '../decks.ts';

export type SlideKind = 'cover' | 'table' | 'bars' | 'quote' | 'text';

const POINT_COST = 40;
const NARROWEST_CELL = 4;
const MONEY_SIGN = /^[£$€¥]$/;
const NUMBER = /^[\s£$€¥+−-]*[\d.,]+\s*(%|[a-zA-Z]{0,3})$/;

const lengthOf = (words = '') => words.length;

function sizeFor(length: number, sizes: [longerThan: number, size: number][], usual: number) {
  return sizes.find(([longerThan]) => length > longerThan)?.[1] ?? usual;
}

export function kindOf(slide: SlideContent, place: number): SlideKind {
  const isOnlyWords = !slide.table && !slide.bars && !slide.points?.length;
  if (slide.cover || (place === 0 && isOnlyWords)) return 'cover';
  if (slide.table) return 'table';
  if (slide.bars) return 'bars';
  return slide.quote ? 'quote' : 'text';
}

export function titleSize({ title }: SlideContent, isWide: boolean) {
  const steps: [number, number][] = isWide
    ? [
        [90, 30],
        [60, 36],
      ]
    : [
        [70, 28],
        [45, 34],
      ];
  return sizeFor(lengthOf(title), steps, 42);
}

export function coverTitleSize({ title, picture }: SlideContent, look: DeckLook) {
  const usual = look === 'night' ? 76 : 66;
  const size = sizeFor(
    lengthOf(title),
    [
      [70, 38],
      [42, 50],
    ],
    usual,
  );
  const besidePicture = look === 'magazine' ? 0.84 : 1;
  return Math.round(size * (picture ? besidePicture : 1.12));
}

export function wordsSize({ text, points = [] }: SlideContent, isWide: boolean) {
  const length = points.reduce((sum, point) => sum + point.length + POINT_COST, lengthOf(text));
  const steps: [number, number][] = isWide
    ? [
        [700, 16],
        [420, 19],
      ]
    : [
        [480, 15],
        [300, 18],
      ];
  return sizeFor(length, steps, isWide ? 22 : 21);
}

export function tableSize({ head, rows }: SlideTable) {
  const widest = Math.max(
    ...[head, ...rows].map(row =>
      row.reduce((sum, cell) => sum + Math.max(NARROWEST_CELL, lengthOf(cell)), 0),
    ),
  );
  const byHeight = sizeFor(
    rows.length,
    [
      [7, 15],
      [5, 17],
    ],
    21,
  );
  const byWidth = sizeFor(
    widest,
    [
      [90, 14],
      [64, 16],
    ],
    21,
  );
  return Math.min(byHeight, byWidth);
}

export function numberWithUnit(value: number, unit: string) {
  const digits = value.toLocaleString('en-GB', { maximumFractionDigits: 2 });
  if (!unit) return digits;
  if (MONEY_SIGN.test(unit)) return (value < 0 ? '−' : '') + unit + digits.replace('-', '');
  return digits + (unit === '%' ? '%' : ` ${unit}`);
}

export const isNumber = (cell?: string) => NUMBER.test(String(cell));

export const numberColumns = ({ head, rows }: SlideTable) =>
  head.map((_, column) => column > 0 && rows.every(row => !row[column] || isNumber(row[column])));

export const quoteSize = ({ quote }: SlideContent) =>
  sizeFor(
    lengthOf(quote),
    [
      [160, 30],
      [90, 38],
    ],
    48,
  );
export const coverWordsSize = ({ text }: SlideContent) => (lengthOf(text) > 120 ? 18 : 22);
export const barsSize = (count: number) => (count > 6 ? 16 : 19);
export const barWidth = (value: number, values: number[]) =>
  `${((Math.abs(value) / Math.max(...values.map(Math.abs), 1e-9)) * 100).toFixed(2)}%`;
