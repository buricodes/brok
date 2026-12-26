import { isMac } from '@/lib/commandKey.ts';

export interface KeyCap {
  id: string;
  name: string;
  width: number;
}
type Key = string | [name: string, width: number];

const TYPED_ON_US_KEYS: Record<string, string[]> = { ':': ['⇧', ';'] };
const LETTERS: Key[][] = [
  [['esc', 1.5], ...'1234567890-=', ['⌫', 1.5]],
  [['⇥', 1.5], ...'QWERTYUIOP[]', ['\\', 1.5]],
  [['⇪', 1.8], ..."ASDFGHJKL;'", ['↵', 2.2]],
];
const ARROWS: Key[] = [
  ['←', 1],
  ['↑↓', 1.2],
  ['→', 1],
];

const shiftRow = (shift: string): Key[] => [[shift, 2.3], ...'ZXCVBNM,./', [shift, 2.8]];
const MAC_BOTTOM: Key[] = [
  ['fn', 1],
  ['⌃', 1.1],
  ['⌥', 1.1],
  ['⌘', 1.4],
  ['space', 6.2],
  ['⌘', 1.4],
  ['⌥', 1.1],
  ...ARROWS,
];
const OTHER_BOTTOM: Key[] = [
  ['Ctrl', 1.6],
  ['fn', 1],
  ['Alt', 1.4],
  ['space', 6.2],
  ['Alt', 1.4],
  ['Ctrl', 1.6],
  ...ARROWS,
];

export function keyRows(): KeyCap[][] {
  const rows = [...LETTERS, shiftRow(isMac() ? '⇧' : 'Shift'), isMac() ? MAC_BOTTOM : OTHER_BOTTOM];
  return rows.map((row, line) =>
    row.map((key, place) => {
      const [name, width] = typeof key === 'string' ? [key, 1] : key;
      return { id: `${line} ${place}`, name, width };
    }),
  );
}

export function litKeys(rows: KeyCap[][], caps: string[]) {
  const all = rows.flat();
  const wanted = caps.flatMap(cap => TYPED_ON_US_KEYS[cap] ?? [cap]);
  const shift = isMac() ? '⇧' : 'Shift';
  return new Set(
    wanted.flatMap(name => all.find(key => key.name === (name === '⇧' ? shift : name))?.id ?? []),
  );
}
