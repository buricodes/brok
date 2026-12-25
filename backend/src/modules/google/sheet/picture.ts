import type {
  Cells,
  GoogleFile,
  Grid,
  GridCell,
  GridRow,
  SheetPart,
  SheetPicture,
  SheetPlan,
} from '../types.ts';
import { columnName, isSame, rangeOf, valuesIn } from './cells.ts';

const MOST_GRIDS = 3;
const MOST_COLUMNS = 7;
const LEAST_COLUMNS = 4;
const ROWS_ABOVE = 3;
const MOST_CHANGED_ROWS = 10;
const LONGEST_VALUE = 80;

interface View {
  part: SheetPart;
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export const shownValue = (value: unknown) => String(value ?? '').slice(0, LONGEST_VALUE);

function viewOf(part: SheetPart): View {
  const isWide = part.w > MOST_COLUMNS;
  const lastColumn = part.col + part.w - 1;
  const left = isWide ? part.col : Math.max(0, lastColumn + 1 - MOST_COLUMNS);
  const widest = left + MOST_COLUMNS - 1;
  return {
    part,
    left,
    right: isWide ? widest : Math.min(widest, Math.max(lastColumn, left + LEAST_COLUMNS - 1)),
    top: Math.max(1, part.row - ROWS_ABOVE),
    bottom: part.row + Math.min(part.values.length, MOST_CHANGED_ROWS) - 1,
  };
}

const areaOf = ({ part, left, right, top, bottom }: View) =>
  rangeOf({ tab: part.tab, left, right, top, bottom });
const firstRowOf = (view: View) => areaOf({ ...view, top: 1, bottom: 1 });

const columnsOf = <Shown>({ left, right }: View, show: (column: number) => Shown) =>
  Array.from({ length: right - left + 1 }, (_, index) => show(left + index));

function cellOf({ part, left, top }: View, found: Cells, row: number, column: number): GridCell {
  const old = found[row - top]?.[column - left];
  const value = part.values[row - part.row]?.[column - part.col];
  const was = part.was[row - part.row]?.[column - part.col];
  return isSame(value, was)
    ? { v: shownValue(old) }
    : { v: shownValue(value), was: shownValue(old), chg: true };
}

function gridOf(view: View, found: Cells, firstRow: Cells): Grid {
  const rows: GridRow[] = [];
  const head = firstRow[0] || [];
  if (view.top > 1 && head.some(Boolean))
    rows.push({
      n: 1,
      head: true,
      cells: columnsOf(view, column => ({ v: shownValue(head[column - view.left]) })),
    });
  for (let row = view.top; row <= view.bottom; row++)
    rows.push({
      n: row,
      head: row === 1,
      cells: columnsOf(view, column => cellOf(view, found, row, column)),
    });
  return { tab: view.part.tab, cols: columnsOf(view, columnName), rows };
}

export async function drawSheet(file: GoogleFile, plan: SheetPlan): Promise<SheetPicture> {
  const views = plan.parts.slice(0, MOST_GRIDS).map(viewOf);
  const ranges = views.flatMap(view => [areaOf(view), firstRowOf(view)]);
  const found = await valuesIn(file, ranges, 'FORMATTED_VALUE');
  const grids = views.map((view, index) => gridOf(view, found[index * 2]!, found[index * 2 + 1]!));
  const cells = grids.flatMap(grid => grid.rows.flatMap(row => row.cells));
  const shown = cells.filter(cell => cell.chg).length;
  return { grids, reach: plan.reach, count: plan.count, more: Math.max(0, plan.count - shown) };
}
