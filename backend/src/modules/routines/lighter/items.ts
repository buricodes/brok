import { Tricks } from '../../approvals/index.ts';

export interface FetchedItem {
  id: string;
  text: string;
  [more: string]: string | number | boolean;
}
type GivenItem = Record<string, unknown> | null | undefined;

const LONGEST_ID = 300;
const LONGEST_TEXT = 900;
const MOST_DETAILS = 12;
const LONGEST_NAME = 30;
const LONGEST_DETAIL = 300;
const PLAIN_KINDS = ['string', 'number', 'boolean'];
const NOT_A_LIST = 'It did not print a JSON list.';

function jsonIn(text: string) {
  try {
    return JSON.parse(text);
  } catch {
    const start = Math.max(0, text.search(/^[[{]/m));
    try {
      return JSON.parse(text.slice(start));
    } catch {
      throw new Error(NOT_A_LIST);
    }
  }
}

const shortDetail = (value: unknown) =>
  (typeof value === 'string' ? value.slice(0, LONGEST_DETAIL) : value) as string | number | boolean;
const detailsOf = (given: object) =>
  Object.entries(given)
    .filter(([name, value]) => !['id', 'text'].includes(name) && PLAIN_KINDS.includes(typeof value))
    .slice(0, MOST_DETAILS)
    .map(([name, value]) => [name.slice(0, LONGEST_NAME), shortDetail(value)]);

const idOf = (given: GivenItem) => String(given?.id ?? given?.url ?? '').slice(0, LONGEST_ID);

function toItem(given: GivenItem): FetchedItem | null {
  const id = idOf(given);
  const text = String(given?.text ?? given?.title ?? '').trim();
  if (!id || !text) return null;
  return { id, text: text.slice(0, LONGEST_TEXT), ...Object.fromEntries(detailsOf(given!)) };
}

export function parseItems(printed: unknown): FetchedItem[] {
  const found = jsonIn(String(printed).trim());
  const list: unknown = Array.isArray(found) ? found : found?.items;
  if (!Array.isArray(list)) throw new Error(NOT_A_LIST);
  const seen = new Set<string>();
  const items: FetchedItem[] = [];
  for (const given of list) {
    const item = seen.has(idOf(given)) ? null : toItem(given);
    if (!item) continue;
    seen.add(idOf(given));
    items.push(item);
  }
  return items;
}

export const withoutTricks = (agentId: string, item: FetchedItem) =>
  Object.fromEntries(
    Object.entries(item).map(([name, value]) => [
      name,
      typeof value === 'string' && name !== 'id'
        ? Tricks.clean(agentId, 'WebFetch', { url: item.url }, value)
        : value,
    ]),
  );
