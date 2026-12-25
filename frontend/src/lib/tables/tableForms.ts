import { isNumeric } from './columnSides.ts';

export type TableForm = 'message' | 'sheet' | 'markdown';
export interface PlainTable {
  rows: string[][];
  isNumber: boolean[];
}

const WIDE_LETTER =
  /\p{Extended_Pictographic}|[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe6f\uff00-\uff60]/u;
const FORMULA = /^[=+@\-\t]/;
const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const widthOf = (text: string) =>
  [...new Intl.Segmenter().segment(text)].reduce(
    (width, { segment }) => width + (WIDE_LETTER.test(segment) ? 2 : 1),
    0,
  );

function padded(text: string, width: number, isRight?: boolean) {
  const space = ' '.repeat(Math.max(0, width - widthOf(text)));
  return isRight ? space + text : text + space;
}

export const withoutFormula = (text: string) => (FORMULA.test(text) && !isNumeric(text) ? `'${text}` : text);

function forMessage({ rows, isNumber }: PlainTable) {
  const widths = isNumber.map((_, column) => Math.max(...rows.map(cells => widthOf(cells[column] ?? ''))));
  const [head = '', ...body] = rows.map(cells =>
    cells
      .map((text, column) => padded(text, widths[column] ?? 0, isNumber[column]))
      .join('  ')
      .trimEnd(),
  );
  const rule = widths.map(width => '-'.repeat(width)).join('  ');
  const table = [head, rule, ...body].join('\n').replaceAll('```', "'''");
  return `\`\`\`\n${table}\n\`\`\``;
}

const forSheet = ({ rows }: PlainTable) =>
  rows.map(cells => cells.map(text => withoutFormula(text).replace(/\t/g, ' ')).join('\t')).join('\n');

function asMarkdown({ rows, isNumber }: PlainTable) {
  const [head = '', ...body] = rows.map(
    cells => `| ${cells.map(text => text.replaceAll('|', '\\|')).join(' | ')} |`,
  );
  const rule = `| ${isNumber.map(isRight => (isRight ? '---:' : '---')).join(' | ')} |`;
  return [head, rule, ...body].join('\n');
}

const FORMS: Record<TableForm, (table: PlainTable) => string> = {
  message: forMessage,
  sheet: forSheet,
  markdown: asMarkdown,
};

export const tableAs = (form: TableForm, table: PlainTable) => FORMS[form](table);

const escaped = (text: string) => text.replace(/[&<>"']/g, letter => ENTITIES[letter] ?? '');

export const tableAsMarkup = ({ rows }: PlainTable) =>
  `<table>${rows
    .map(cells => `<tr>${cells.map(text => `<td>${escaped(withoutFormula(text))}</td>`).join('')}</tr>`)
    .join('')}</table>`;
