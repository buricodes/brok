import type { Item } from '../types.ts';

type Fields = Record<string, unknown>;
interface FoundList {
  depth: number;
  list: Fields[];
}

const KEY_FIELDS = ['identifier', 'id', 'url', 'key', 'uuid', 'number'];
const LABEL_FIELDS = ['title', 'name', 'subject', 'summary', 'identifier', 'text', 'description'];
const MOST_LOOKED_AT = 4000;
const MOST_ITEMS = 500;
const LABEL_LENGTH = 200;
const DEEPEST = 6;
const DEEPEST_EMPTY = 2;
const EMPTY_LIST: FoundList = { depth: 9, list: [] };
const ENOUGH_WITH_KEYS = 0.8;

function firstOf(fields: Fields, names: string[]) {
  for (const name of names) {
    const value = fields[name];
    if ((typeof value === 'string' && value.trim()) || typeof value === 'number') return String(value);
    const inner = value && typeof value === 'object' ? (value as Fields).name : null;
    if (typeof inner === 'string') return inner;
  }
  return '';
}

function parsed(value: unknown) {
  if (typeof value !== 'string') return value;
  const text = value.trim();
  if (!/^[[{]/.test(text)) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const isFields = (value: unknown): value is Fields =>
  !!value && typeof value === 'object' && !Array.isArray(value);

function better(found: FoundList | null, list: unknown[], depth: number) {
  if (!list.length) return found || depth > DEEPEST_EMPTY ? found : EMPTY_LIST;
  const withKeys = list.filter(isFields).filter(fields => firstOf(fields, KEY_FIELDS));
  const isList = withKeys.length >= list.length * ENOUGH_WITH_KEYS;
  return isList && (!found || depth < found.depth) ? { depth, list: withKeys } : found;
}

function nearestList(value: unknown) {
  let found: FoundList | null = null;
  let left = MOST_LOOKED_AT;
  const search = (inside: unknown, depth: number) => {
    if (!inside || typeof inside !== 'object' || depth > DEEPEST || left-- < 0) return;
    if (Array.isArray(inside)) found = better(found, inside, depth);
    for (const child of Object.values(inside)) search(child, depth + 1);
  };
  search(value, 0);
  return found as FoundList | null;
}

const toItem = (fields: Fields): Item => ({
  key: firstOf(fields, KEY_FIELDS),
  text: firstOf(fields, LABEL_FIELDS).replace(/\s+/g, ' ').slice(0, LABEL_LENGTH),
});

export function itemsIn(value: unknown): Item[] | null {
  const found = nearestList(parsed(value));
  return found && found.list.slice(0, MOST_ITEMS).map(toItem);
}
