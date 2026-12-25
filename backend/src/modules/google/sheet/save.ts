import { ChangedMeanwhile } from '../changes/errors.ts';
import { askGoogle } from '../request.ts';
import type { Cells, GoogleFile, Grid, SheetPart, SheetPlan, SheetUndo } from '../types.ts';
import type { ChangedCell } from './cells.ts';
import {
  changedCells,
  columnIndex,
  inShapeOf,
  isDifferent,
  rangeOf,
  rangeOfPart,
  valuesIn,
} from './cells.ts';
import { shownValue } from './picture.ts';

interface CellWrite {
  range: string;
  values: Cells;
}

const isFormula = ({ values }: CellWrite) => String(values[0]![0]).startsWith('=');

const writesFor = (parts: SheetPart[], wanted: 'value' | 'was'): CellWrite[] =>
  parts.flatMap(part =>
    changedCells(part).map((cell: ChangedCell) => {
      const row = part.row + cell.row;
      const column = part.col + cell.column;
      const range = rangeOf({ tab: part.tab, left: column, right: column, top: row, bottom: row });
      return { range, values: [[cell[wanted]]] };
    }),
  );

const write = (file: GoogleFile, data: CellWrite[], valueInputOption: 'USER_ENTERED' | 'RAW') =>
  askGoogle(file, `/v4/spreadsheets/${file.id}/values:batchUpdate`, {
    method: 'POST',
    body: { valueInputOption, data },
  });

export async function saveSheet(file: GoogleFile, { parts }: SheetPlan): Promise<SheetUndo> {
  const ranges = parts.map(rangeOfPart);
  const before = await valuesIn(file, ranges, 'FORMULA');
  if (parts.some((part, index) => isDifferent(part.was, before[index]!)))
    throw new ChangedMeanwhile('Somebody changed those cells in the meantime.');
  await write(file, writesFor(parts, 'value'), 'USER_ENTERED');
  const after = await valuesIn(file, ranges, 'FORMULA');
  return {
    parts: parts.map((part, index) => ({
      ...part,
      values: inShapeOf(part.values, after[index]!),
      sent: part.values,
    })),
  };
}

export async function undoSheet(file: GoogleFile, { parts }: SheetUndo) {
  const found = await valuesIn(file, parts.map(rangeOfPart), 'FORMULA');
  if (parts.some((part, index) => isDifferent(part.values, found[index]!)))
    throw new Error('Those cells were changed again since, so Brok left them alone.');
  const writes = writesFor(parts, 'was');
  const plain = writes.filter(each => !isFormula(each));
  const formulas = writes.filter(isFormula);
  if (plain.length) await write(file, plain, 'RAW');
  if (formulas.length) await write(file, formulas, 'USER_ENTERED');
}

function withResults(grid: Grid, { row: firstRow, col }: SheetPart, found: Cells): Grid {
  const resultAt = (row: number, column: string) =>
    shownValue(found[row - firstRow]?.[columnIndex(column) - col]);
  const rows = grid.rows.map(row => ({
    ...row,
    cells: row.cells.map((cell, index) =>
      cell.chg ? { ...cell, v: resultAt(row.n, grid.cols[index]!) } : cell,
    ),
  }));
  return { ...grid, rows };
}

export async function gridsWithResults(file: GoogleFile, grids: Grid[], { parts }: SheetUndo) {
  const found = await valuesIn(file, parts.map(rangeOfPart), 'FORMATTED_VALUE');
  return grids.map((grid, index) => withResults(grid, parts[index]!, found[index]!));
}
