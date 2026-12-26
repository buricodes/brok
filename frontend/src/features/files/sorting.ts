export interface Order {
  column: number;
  isUp: boolean;
}

const DAY_FIRST = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/;
const WITH_MONTH_NAME = /^\d{1,2}\.? [a-z]{3,9}\.?(?: \d{4})?$/i;
const NUMBER = /^[-+−]?[£$€¥]?[-+−]?\d[\d.,'’\s]*(?:%|[a-z]{1,3})?$/i;
const ANY_YEAR = ' 2000';
const words = new Intl.Collator('en-GB', { numeric: true, sensitivity: 'base' });

function dateIn(text: string) {
  const [, day, month, year] = DAY_FIRST.exec(text) ?? [];
  if (year) return Date.UTC(Number(year), Number(month) - 1, Number(day));
  if (!WITH_MONTH_NAME.test(text)) return NaN;
  return Date.parse(/\d{4}$/.test(text) ? text : text + ANY_YEAR);
}

function numberIn(text: string) {
  if (!NUMBER.test(text)) return NaN;
  const digits = text.replace('−', '-').replace(/[^\d.,-]/g, '');
  const isCommaDecimal = /,\d{1,2}$/.test(digits) || /\.\d{3},\d+$/.test(digits);
  return Number(isCommaDecimal ? digits.replaceAll('.', '').replace(',', '.') : digits.replaceAll(',', ''));
}

function readerFor(cells: string[]) {
  const filled = cells.filter(Boolean);
  return [dateIn, numberIn].find(read => filled.every(text => !Number.isNaN(read(text))));
}

function compareBy(cells: string[]) {
  const read = readerFor(cells);
  return read ? (a: string, b: string) => read(a) - read(b) : words.compare;
}

export function sorted(rows: string[][], order: Order | null) {
  if (!order) return rows;
  const cellOf = (row: string[]) => row[order.column] ?? '';
  const compare = compareBy(rows.map(cellOf));
  const direction = order.isUp ? 1 : -1;
  return rows.toSorted((first, second) => {
    const [a, b] = [cellOf(first), cellOf(second)];
    if (!a || !b) return Number(!a) - Number(!b);
    return compare(a, b) * direction;
  });
}

export function nextOrder(order: Order | null, column: number): Order | null {
  if (order?.column !== column) return { column, isUp: true };
  return order.isUp ? { column, isUp: false } : null;
}
