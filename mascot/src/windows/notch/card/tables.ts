import type { CardNews, CardTable, TableOrder } from './types.ts';

function numberIn(value: string | number) {
  const plain = String(value)
    .replace(/[£$€¥,%\s]/g, '')
    .replace('\u2212', '-');
  const number = parseFloat(plain);
  return Number.isFinite(number) ? number : null;
}

export function sortedRows({ rows }: CardTable, order?: TableOrder) {
  if (!order) return rows;
  const { column, direction } = order;
  const cellOf = (row: CardTable['rows'][number]) => row[column] ?? '';
  const isNumbers = rows.every(row => numberIn(cellOf(row)) !== null || cellOf(row) === '');
  const byNumber = (value: string | number) => numberIn(value) ?? -Infinity;
  return [...rows].sort((a, b) => {
    const [one, other] = [cellOf(a), cellOf(b)];
    const difference = isNumbers
      ? byNumber(one) - byNumber(other)
      : String(one).localeCompare(String(other), 'en-GB', { numeric: true });
    return direction * difference;
  });
}

export function withUnit(value: number, unit = '') {
  const size = Math.abs(value).toLocaleString('en-GB');
  const sign = value < 0 ? '\u2212' : '';
  if (/^[£$€¥]$/.test(unit)) return `${sign}${unit}${size}`;
  return `${sign}${size}${unit ? ` ${unit}` : ''}`;
}

function safeCell(value: string | number) {
  const text = String(value);
  const looksLikeFormula = /^[=+\-@\t\r]/.test(text) && !/^[-+]?\d[\d,.]*%?$/.test(text);
  const safe = looksLikeFormula ? `'${text}` : text;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
export const tableAsCsv = (table: CardTable, order?: TableOrder) =>
  [table.columns, ...sortedRows(table, order)].map(row => `${row.map(safeCell).join(',')}\n`).join('');

const markdownRow = (row: (string | number)[]) =>
  `| ${row.map(cell => String(cell).replace(/\|/g, '\\|')).join(' | ')} |`;

function markdownTable(table: CardTable, order?: TableOrder) {
  const { columns } = table;
  return [columns, columns.map(() => '---'), ...sortedRows(table, order)].map(markdownRow).join('\n');
}
function boxOf(done?: boolean) {
  if (done === undefined) return '';
  return done ? '[x] ' : '[ ] ';
}

export function cardAsMarkdown(card: CardNews, order?: TableOrder) {
  const { title, takeaway, text, metrics, items, bars, unit, table } = card;
  const parts = [
    `# ${title}`,
    takeaway && `**${takeaway}**`,
    text,
    metrics
      ?.map(({ label, value, note }) => `- **${label}:** ${value}${note ? ` (${note})` : ''}`)
      .join('\n'),
    items?.map(item => `- ${boxOf(item.done)}${item.text}`).join('\n'),
    bars?.map(({ label, value }) => `- ${label}: ${value}${unit ? ` ${unit}` : ''}`).join('\n'),
    table && markdownTable(table, order),
  ];
  return `${parts.filter(part => part !== undefined && part !== '').join('\n\n')}\n`;
}
