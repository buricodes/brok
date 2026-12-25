import type { Card, CardButton, CardInput, CardItem } from './types.ts';

type Loose = Record<string, unknown>;

const LONGEST_TEXT = 1200;
const MOST_ITEMS = 12;
const MOST_ROWS = 12;
const MOST_COLUMNS = 6;
const MOST_METRICS = 4;
const MOST_ACTIONS = 3;
const MOST_BARS = 8;
const NEEDS = 'A card needs a title and at least one of text, metrics, items, bars or table.';
const LISTS = ['metrics', 'items', 'bars', 'actions'] as const;
const CONTENT = ['text', 'metrics', 'items', 'bars', 'table'] as const;

const oneLine = (value: unknown, longest = 120) =>
  String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, longest);

const isObject = (value: unknown): value is Loose => !!value && typeof value === 'object';
const objectsIn = (list: unknown[]): Loose[] => list.filter(isObject);

function cleanButton(given: unknown): CardButton | null {
  if (!isObject(given)) return null;
  const label = oneLine(given.label, 24);
  const send = oneLine(given.send, 600);
  return label && send ? { label, send } : null;
}

const cleanMetrics = (given: unknown[]) =>
  objectsIn(given)
    .slice(0, MOST_METRICS)
    .map(({ label, value, note }) => ({
      label: oneLine(label, 40),
      value: oneLine(value, 24),
      note: oneLine(note, 40),
    }))
    .filter(({ label, value }) => label && value);

function cleanItem(given: string | Loose): CardItem {
  if (typeof given === 'string') return { text: oneLine(given) };
  const button = cleanButton(given.do);
  return {
    text: oneLine(given.text),
    ...(typeof given.done === 'boolean' ? { done: given.done } : {}),
    ...(button ? { do: button } : {}),
  };
}
const cleanItems = (given: unknown[]) =>
  given
    .filter(item => typeof item === 'string' || isObject(item))
    .slice(0, MOST_ITEMS)
    .map(cleanItem)
    .filter(item => item.text);

const cleanActions = (given: unknown[]) =>
  objectsIn(given)
    .map(cleanButton)
    .filter(button => button !== null)
    .slice(0, MOST_ACTIONS);

const cleanBars = (given: unknown[]) =>
  objectsIn(given)
    .slice(0, MOST_BARS)
    .map(({ label, value }) => ({ label: oneLine(label, 30), value: Number(value) }))
    .filter(({ label, value }) => label && Number.isFinite(value));

function cleanTable(givenColumns: unknown[], givenRows: unknown[]) {
  const columns = givenColumns.slice(0, MOST_COLUMNS).map(name => oneLine(name, 30));
  const cleanRow = (row: unknown) =>
    columns.map((_, index) => oneLine(Array.isArray(row) ? row[index] : '', 60));
  return { columns, rows: givenRows.slice(0, MOST_ROWS).map(cleanRow) };
}

export function cleanCard(input: CardInput): Card {
  if (!isObject(input)) throw new Error(NEEDS);
  const { text, metrics, items, takeaway, actions, bars, table }: CardInput = input;
  const card: Card = { title: oneLine(input.title, 80) };
  if (text) card.text = String(text).trim().slice(0, LONGEST_TEXT);
  if (Array.isArray(metrics)) card.metrics = cleanMetrics(metrics);
  if (Array.isArray(items)) card.items = cleanItems(items);
  if (takeaway) card.takeaway = oneLine(takeaway, 140);
  if (Array.isArray(actions)) card.actions = cleanActions(actions);
  if (Array.isArray(bars)) card.bars = cleanBars(bars);
  if (card.bars?.length) card.unit = oneLine(input.unit, 8);
  if (table && Array.isArray(table.columns) && Array.isArray(table.rows))
    card.table = cleanTable(table.columns, table.rows);
  for (const list of LISTS) if (card[list] && !card[list].length) delete card[list];
  if (!card.title || !CONTENT.some(part => card[part])) throw new Error(NEEDS);
  return card;
}
