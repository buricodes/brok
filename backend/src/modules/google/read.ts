import { findFile } from './access.ts';
import { columnName, firstCellOf, quotedTab, tabsOf, valuesIn } from './sheet/cells.ts';
import { textOf } from './text/lines.ts';
import type { GoogleFile, ReadRequest } from './types.ts';

const LONGEST_TEXT = 80_000;
const MOST_ROWS = 400;
const EMPTY = '(empty)';

async function readText(file: GoogleFile) {
  const { lines } = await textOf(file);
  const text = lines.join('\n');
  if (text.length > LONGEST_TEXT) return `${text.slice(0, LONGEST_TEXT)}\n(cut short here)`;
  return text || EMPTY;
}

async function readSheet(file: GoogleFile, asked: ReadRequest) {
  const tabs = await tabsOf(file);
  const firstTab = tabs[0]!.name;
  const range = asked.range ? String(asked.range) : quotedTab(firstTab);
  const [rows] = await valuesIn(file, [range], asked.formulas ? 'FORMULA' : 'FORMATTED_VALUE');
  const hasFirstCell = asked.range && /\d/.test(range.split('!').pop()!);
  const from = hasFirstCell ? firstCellOf(range, firstTab) : { row: 1, col: 0 };
  const shown = rows!.slice(0, MOST_ROWS).map((cells, index) => `${from.row + index}\t${cells.join('\t')}`);
  const left = rows!.length - shown.length;
  return [
    `Sheets in this file: ${tabs.map(tab => `${tab.name} (${tab.rows} rows)`).join(', ')}`,
    `Shown: ${range}. The first number on each line is the row, the first column is ${columnName(from.col)}.`,
    shown.join('\n').slice(0, LONGEST_TEXT) || EMPTY,
    ...(left > 0 ? [`(${left} more rows, ask for a range)`] : []),
  ].join('\n');
}

export async function read(botId: string, asked: ReadRequest) {
  const file = findFile(botId, asked.file);
  return file.kind === 'sheet' ? readSheet(file, asked) : readText(file);
}
