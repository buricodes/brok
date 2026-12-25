import { now, rid } from '../../../lib/store.ts';
import { askHands } from '../hands.ts';
import { cleanCard } from './cleanCard.ts';
import type { Card, CardChange, CardItem } from './types.ts';

interface ShownCard {
  card: Card;
  at: number;
  gone: boolean;
}

const STAYS_FRESH_MS = 12 * 3600_000;
const REWORDED = ['title', 'text', 'takeaway'] as const;

let shown: ShownCard | null = null;

export async function putCard(card: Card) {
  card.id ||= rid('card_');
  shown = { card, at: now(), gone: false };
  const answer = await askHands('card', { card });
  if (answer.error) throw new Error(answer.error);
  return card;
}

export function cardState({ id, gone, done }: { id?: unknown; gone?: unknown; done?: unknown }) {
  if (!shown || shown.card.id !== id) return false;
  if (gone) shown.gone = true;
  if (Array.isArray(done))
    shown.card.items?.forEach((item, index) => {
      if (item.done !== undefined && typeof done[index] === 'boolean') item.done = done[index];
    });
  return true;
}

function describeTick({ done }: CardItem) {
  if (done === undefined) return '';
  return done ? '[ticked] ' : '[not ticked] ';
}
const describeRows = ({ items = [] }: Card) =>
  items.map((item, index) => `${index + 1}. ${describeTick(item)}${item.text}`).join('\n');

export function cardNote() {
  if (!shown || shown.gone || now() - shown.at > STAYS_FRESH_MS) return '';
  const { card } = shown;
  const rows = card.items ? ` Its rows:\n${describeRows(card)}\n` : ' ';
  return `(Context: a card is up in the user's notch, titled “${card.title}”.${rows}If they ask to add to it, remove, tick or change it, use edit_card on it instead of making a new card.)\n\n`;
}

const positionsIn = (given: unknown) =>
  (Array.isArray(given) ? given : [given])
    .map(Number)
    .filter(number => Number.isInteger(number) && number >= 1)
    .map(number => number - 1);

function setTicks(items: CardItem[], given: unknown, done: boolean) {
  for (const position of positionsIn(given ?? [])) if (items[position]) items[position].done = done;
}

export async function editCard(change: CardChange) {
  const card: Card = structuredClone(shown!.card);
  const items = card.items || [];
  setTicks(items, change.tick, true);
  setTicks(items, change.untick, false);
  const removed = new Set(positionsIn(change.remove ?? []));
  card.items = items.filter((_, position) => !removed.has(position));
  if (Array.isArray(change.add)) card.items.push(...change.add);
  for (const part of REWORDED) if (typeof change[part] === 'string') card[part] = change[part];
  const changed = await putCard({ ...cleanCard(card), id: card.id });
  return `The card now reads:\n${changed.title}\n${describeRows(changed) || changed.text || ''}`;
}

export const hasCard = () => !!shown && !shown.gone;
