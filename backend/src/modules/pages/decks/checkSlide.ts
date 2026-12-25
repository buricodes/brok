import type { Slide, SlideBars, SlideDraft, SlideTable } from '../types.ts';

const LONGEST = {
  title: 110,
  text: 600,
  quote: 260,
  point: 150,
  heading: 40,
  cell: 70,
  label: 40,
  unit: 8,
  alt: 200,
  note: 3000,
};
const MOST_POINTS = 7;
const MOST_COLUMNS = 6;
const MOST_ROWS = 9;
const MOST_BARS = 9;

const oneLine = (value: unknown) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();

function shortLine(value: unknown, most: number, what: string, slideNumber: number) {
  const line = oneLine(value);
  if (line.length > most)
    throw new Error(
      `Slide ${slideNumber}: the ${what} is too long. Keep it under ${most} characters, say one thing per slide and put the rest in note.`,
    );
  return line;
}

function checkText(text: unknown, slideNumber: number) {
  const checked = String(text).trim();
  if (checked.length > LONGEST.text)
    throw new Error(`Slide ${slideNumber} has too much text. Keep it under ${LONGEST.text} characters.`);
  return checked;
}

function checkPoints(points: unknown[], slideNumber: number) {
  if (points.length > MOST_POINTS)
    throw new Error(`Slide ${slideNumber} has more than seven points. Split it.`);
  return points.map(point => shortLine(point, LONGEST.point, 'point', slideNumber)).filter(Boolean);
}

function isTable({ head, rows }: NonNullable<SlideDraft['table']>) {
  if (!Array.isArray(head) || !Array.isArray(rows)) return false;
  const columnsFit = head.length > 0 && head.length <= MOST_COLUMNS;
  return columnsFit && rows.length > 0 && rows.length <= MOST_ROWS;
}

function checkTable(table: NonNullable<SlideDraft['table']>, slideNumber: number): SlideTable {
  if (!isTable(table))
    throw new Error(
      `Slide ${slideNumber}: a table has head (up to ${MOST_COLUMNS} columns) and rows (1 to ${MOST_ROWS}).`,
    );
  const { head, rows, mark } = table;
  const checkRow = (row: unknown) => {
    const cells = ([] as unknown[]).concat(row);
    return head.map((_, column) => shortLine(cells[column], LONGEST.cell, 'table cell', slideNumber));
  };
  return {
    head: head.map(heading => shortLine(heading, LONGEST.heading, 'table heading', slideNumber)),
    rows: rows.map(checkRow),
    ...(Number.isInteger(mark) && rows[mark as number] ? { mark: mark as number } : {}),
  };
}

function checkBars(bars: NonNullable<SlideDraft['bars']>, slideNumber: number): SlideBars {
  const values = (bars.values || []).map(Number);
  const areNumbers = values.length > 0 && values.length <= MOST_BARS && values.every(Number.isFinite);
  if (!areNumbers || bars.labels?.length !== values.length)
    throw new Error(
      `Slide ${slideNumber}: bars needs labels and the same number of values (1 to ${MOST_BARS} numbers).`,
    );
  const mark = bars.mark as number;
  return {
    labels: bars.labels.map(label => shortLine(label, LONGEST.label, 'label', slideNumber)),
    values,
    unit: oneLine(bars.unit).slice(0, LONGEST.unit),
    ...(Number.isInteger(mark) && mark in values ? { mark } : {}),
  };
}

const pictureName = (picture: unknown) =>
  String(picture)
    .replace(/^images\//, '')
    .toLowerCase();

export function checkSlide(draft: SlideDraft, slideNumber: number): Slide {
  if (!draft || typeof draft !== 'object') throw new Error(`Slide ${slideNumber} is not an object.`);
  const slide: Slide = { title: shortLine(draft.title, LONGEST.title, 'title', slideNumber) };
  if (!slide.title && !draft.quote) throw new Error(`Slide ${slideNumber} needs a title.`);
  if (draft.text) slide.text = checkText(draft.text, slideNumber);
  if (draft.quote) slide.quote = shortLine(draft.quote, LONGEST.quote, 'quote', slideNumber);
  if (draft.cover) slide.cover = true;
  if (draft.points?.length) slide.points = checkPoints(draft.points, slideNumber);
  if (draft.table) slide.table = checkTable(draft.table, slideNumber);
  if (draft.bars) slide.bars = checkBars(draft.bars, slideNumber);
  if (draft.picture) slide.picture = pictureName(draft.picture);
  if (draft.alt) slide.alt = oneLine(draft.alt).slice(0, LONGEST.alt);
  if (draft.note) slide.note = String(draft.note).trim().slice(0, LONGEST.note);
  if (slide.table && slide.points)
    throw new Error(`Slide ${slideNumber} has a table and points. Use two slides.`);
  return slide;
}
