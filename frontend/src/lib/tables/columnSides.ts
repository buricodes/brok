export type ColumnSide = 'start' | 'middle' | 'end';

const NUMERIC = /^[\s\u00a0]*(?:[-+−]?[£$€¥]?|[£$€¥][-+−]?)\d[\d.,\s\u00a0]*(?:%|[a-zA-Z]{1,3})?[\s\u00a0]*$/;
const NOTHING = /^[\s\u00a0–—-]*$/;
const MARKS = /[*_`~]/g;

export const isNumeric = (text: string) => NUMERIC.test(text);

function sideOf(align: string, cells: string[]): ColumnSide {
  if (/^:.*:$/.test(align)) return 'middle';
  if (align.endsWith(':')) return 'end';
  if (align.startsWith(':')) return 'start';
  const filled = cells.map(text => text.replace(MARKS, '')).filter(text => !NOTHING.test(text));
  return filled.length && filled.every(isNumeric) ? 'end' : 'start';
}

export const columnSides = (columns: number, align: string[], rows: string[][]) =>
  Array.from({ length: columns }, (_, column) =>
    sideOf(
      align[column] ?? '',
      rows.map(cells => cells[column] ?? ''),
    ),
  );
