import type {
  Cell,
  Cells,
  ChangeRequest,
  GivenCells,
  GoogleFile,
  OutsideFormula,
  SheetPart,
  SheetPlan,
  SheetTab,
} from '../types.ts';
import { changedCells, columnName, firstCellOf, inShapeOf, rangeOfPart, tabsOf, valuesIn } from './cells.ts';

const MOST_RANGES = 20;
const MOST_CELLS = 2000;
const MOST_OUTSIDE_FORMULAS = 10;
const LONGEST_FORMULA = 2000;
const REACHES_OUTSIDE = /\b(IMPORT\w*|IMAGE|HYPERLINK|WEBSERVICE|GOOGLEFINANCE)\s*\(/i;

type NewPart = Omit<SheetPart, 'was'>;

function tabNamed(name: string, tabs: SheetTab[]) {
  const tab = tabs.find(each => each.name.toLowerCase() === name.toLowerCase());
  if (tab) return tab;
  const names = tabs.map(each => each.name).join(', ');
  throw new Error(`There is no sheet called ${name}. This file has: ${names}.`);
}

const isListOfRows = (values: unknown): values is Cells =>
  Array.isArray(values) && !!values.length && values.every(cells => Array.isArray(cells));

function givenCell(value: Cell): Cell {
  if (value === null || value === undefined) return null;
  return typeof value === 'object' ? JSON.stringify(value) : value;
}

function newPart({ range, values }: GivenCells, tabs: SheetTab[], cellsBefore: number): NewPart {
  const { tab: name, row, col } = firstCellOf(range, tabs[0]!.name);
  const tab = tabNamed(name, tabs);
  if (!isListOfRows(values)) throw new Error('values must be a list of rows, each a list of cells.');
  const width = Math.max(...values.map(cells => cells.length));
  if (!width || cellsBefore + values.length * width > MOST_CELLS)
    throw new Error(`Change between 1 and ${MOST_CELLS} cells at a time.`);
  if (row + values.length - 1 > tab.rows || col + width > tab.cols)
    throw new Error(
      `That runs past the end of ${tab.name}, which has ${tab.rows} rows and ${tab.cols} columns.`,
    );
  const rows = values.map(cells => Array.from({ length: width }, (_, column) => givenCell(cells[column])));
  return { tab: tab.name, row, col, w: width, values: rows };
}

function newParts(given: GivenCells[], tabs: SheetTab[]) {
  const parts: NewPart[] = [];
  let count = 0;
  for (const cells of given.slice(0, MOST_RANGES)) {
    const part = newPart(cells, tabs, count);
    count += part.values.length * part.w;
    parts.push(part);
  }
  return parts;
}

function withOldValues(part: NewPart, found: Cells): SheetPart {
  const was = inShapeOf(part.values, found);
  const values = part.values.map((cells, row) =>
    cells.map((value, column) => (value === null ? was[row]![column] : value)),
  );
  return { ...part, values, was };
}

const outsideFormulas = (part: SheetPart): OutsideFormula[] =>
  changedCells(part)
    .filter(({ value }) => REACHES_OUTSIDE.test(String(value)))
    .map(({ row, column, value }) => ({
      at: `${part.tab}, ${columnName(part.col + column)}${part.row + row}`,
      v: String(value).slice(0, LONGEST_FORMULA),
    }));

export async function planSheet(file: GoogleFile, { cells }: ChangeRequest): Promise<SheetPlan> {
  const given = ([] as GivenCells[]).concat(cells || []);
  if (!given.length) throw new Error('Give the cells to change.');
  const added = newParts(given, await tabsOf(file));
  const found = await valuesIn(file, added.map(rangeOfPart), 'FORMULA');
  const parts = added.map((part, index) => withOldValues(part, found[index]!));
  const count = parts.flatMap(changedCells).length;
  if (!count) throw new Error('Those cells already say that, so there is nothing to change.');
  const reach = parts.flatMap(outsideFormulas);
  if (reach.length > MOST_OUTSIDE_FORMULAS)
    throw new Error(
      'Change at most 10 formulas that load something from the internet at a time, so the user can look at each one.',
    );
  return { parts, count, risky: reach.length > 0, reach };
}
