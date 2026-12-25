import { askGoogle } from '../request.ts';
import type { Cell, Cells, GoogleFile, SheetPart, SheetProperties, SheetTab, SheetValues } from '../types.ts';

const LETTERS = 26;
const LETTER_BEFORE_A = 64;
const RANGE = /^(?:(?:'((?:[^']|'')+)'|([^!]+))!)?\$?([A-Z]{1,3})\$?(\d{1,7})(?::\$?[A-Z]{1,3}\$?\d{1,7})?$/i;

type Shown = 'FORMULA' | 'FORMATTED_VALUE';
export interface Area {
  tab: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export const isSame = (one: unknown, other: unknown) => String(one ?? '') === String(other ?? '');

export function columnName(index: number) {
  let name = '';
  for (let rest = index + 1; rest > 0; rest = Math.floor((rest - 1) / LETTERS))
    name = String.fromCharCode(LETTER_BEFORE_A + 1 + ((rest - 1) % LETTERS)) + name;
  return name;
}
export const columnIndex = (name: string) =>
  [...name].reduce((index, letter) => index * LETTERS + letter.charCodeAt(0) - LETTER_BEFORE_A, 0) - 1;

export const quotedTab = (name: string) => `'${name.replace(/'/g, "''")}'`;
export const rangeOf = ({ tab, left, top, right, bottom }: Area) =>
  `${quotedTab(tab)}!${columnName(left)}${top}:${columnName(right)}${bottom}`;
export const rangeOfPart = ({ tab, row, col, w, values }: Omit<SheetPart, 'was'>) =>
  rangeOf({ tab, left: col, top: row, right: col + w - 1, bottom: row + values.length - 1 });

export function firstCellOf(range: unknown, firstTab: string) {
  const [, quoted, plain, column, row] = RANGE.exec(String(range || '').trim()) || [];
  if (!column || Number(row) < 1)
    throw new Error(`Give each range with its first cell, such as Sheet1!A5. “${range}” does not work.`);
  return {
    tab: quoted?.replace(/''/g, "'") || plain || firstTab,
    col: columnIndex(column.toUpperCase()),
    row: Number(row),
  };
}

export async function valuesIn(file: GoogleFile, ranges: string[], shown: Shown): Promise<Cells[]> {
  const asked = ranges.map(range => `ranges=${encodeURIComponent(range)}`).join('&');
  const answer = await askGoogle<SheetValues>(
    file,
    `/v4/spreadsheets/${file.id}/values:batchGet?valueRenderOption=${shown}&${asked}`,
  );
  return (answer.valueRanges || []).map(({ values }) => values || []);
}

export async function tabsOf(file: GoogleFile): Promise<SheetTab[]> {
  const { sheets } = await askGoogle<SheetProperties>(
    file,
    `/v4/spreadsheets/${file.id}?fields=sheets.properties(title,gridProperties(rowCount,columnCount))`,
  );
  return sheets.map(({ properties: { title, gridProperties } }) => ({
    name: title,
    rows: gridProperties?.rowCount || 0,
    cols: gridProperties?.columnCount || 0,
  }));
}

export const inShapeOf = (shape: Cells, found: Cells): Cells =>
  shape.map((cells, row) => cells.map((_, column) => found[row]?.[column] ?? ''));

export const isDifferent = (known: Cells, found: Cells) =>
  known.some((cells, row) => cells.some((value, column) => !isSame(value, found[row]?.[column])));

export interface ChangedCell {
  row: number;
  column: number;
  value: Cell;
  was: Cell;
}
export const changedCells = ({ sent, values, was }: SheetPart): ChangedCell[] =>
  (sent || values)
    .flatMap((cells, row) => cells.map((value, column) => ({ row, column, value, was: was[row]![column] })))
    .filter(cell => !isSame(cell.value, cell.was));
