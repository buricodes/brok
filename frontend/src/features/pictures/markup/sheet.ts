export type Point = [x: number, y: number];

export interface Mark {
  id: number;
  x: number;
  y: number;
  lines: Point[][];
  text: string;
}
export interface Sheet {
  marks: Mark[];
  all: string;
}
export type NoteId = number | 'all';

const MOST_KEPT = 8;
const EMPTY: Sheet = { marks: [], all: '' };
const kept = new Map<string, Sheet>();

export function openSheet(picture: string) {
  const sheet = kept.get(picture) ?? EMPTY;
  kept.delete(picture);
  kept.set(picture, sheet);
  const [oldest] = kept.keys();
  if (kept.size > MOST_KEPT && oldest !== undefined) kept.delete(oldest);
  return sheet;
}

export function keepSheet(picture: string, sheet: Sheet) {
  kept.set(picture, sheet);
  return sheet;
}

export const emptySheet = (picture: string) => keepSheet(picture, EMPTY);

const highest = (line: Point[]) => line.reduce((top, point) => (point[1] < top[1] ? point : top));

export function addLine({ marks, all }: Sheet, line: Point[], id: number): Sheet {
  const last = marks.at(-1);
  if (last?.lines.length && !last.text.trim())
    return { all, marks: [...marks.slice(0, -1), { ...last, lines: [...last.lines, line] }] };
  const [x, y] = highest(line);
  return { all, marks: [...marks, { id, x, y, lines: [line], text: '' }] };
}

export const addPin = ({ marks, all }: Sheet, [x, y]: Point, id: number): Sheet => ({
  all,
  marks: [...marks, { id, x, y, lines: [], text: '' }],
});

export const joinsLastMark = ({ marks }: Sheet) => !!marks.at(-1)?.lines.length && !marks.at(-1)?.text.trim();

export function withoutLast({ marks, all }: Sheet): Sheet {
  const last = marks.at(-1);
  if (!last) return { marks, all };
  const before = marks.slice(0, -1);
  return {
    all,
    marks: last.lines.length > 1 ? [...before, { ...last, lines: last.lines.slice(0, -1) }] : before,
  };
}

export const withNote = ({ marks, all }: Sheet, id: NoteId, text: string): Sheet =>
  id === 'all'
    ? { marks, all: text }
    : { all, marks: marks.map(mark => (mark.id === id ? { ...mark, text } : mark)) };

export function whatIsMissing({ marks, all }: Sheet): { note: NoteId; fault: string } | null {
  if (!marks.length && !all.trim())
    return { note: 'all', fault: 'Mark a spot or write what should change first.' };
  const place = marks.findIndex(({ text }) => !text.trim());
  const mark = marks[place];
  return mark ? { note: mark.id, fault: `Say what should change at mark ${place + 1}.` } : null;
}
