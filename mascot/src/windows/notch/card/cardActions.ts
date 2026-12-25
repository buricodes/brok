import { mac } from '../bridge.ts';
import { startTalk } from '../conversation/startTalk.ts';
import { notch, USUAL_WIDTH } from '../state/NotchStore.ts';
import { cardAsMarkdown, tableAsCsv } from './tables.ts';
import type { CardButton, CardNews, ShownCard } from './types.ts';

const NEW_ROWS_MS = 1400;
const AFTER_ACTION_MS = 900;
const KEPT_MS = 1600;

const current = () => notch.state.card;
const change = (part: Partial<ShownCard>) => {
  const card = current();
  if (card) notch.change({ card: { ...card, ...part } });
};

export function reopenCard(cardWidth = USUAL_WIDTH) {
  notch.change({ cardWidth });
  change({ isOpen: true });
}
export const openCardHere = () => {
  const width = document.getElementById('notch')?.offsetWidth ?? 0;
  reopenCard(Math.max(USUAL_WIDTH, width));
};
export const foldCard = () => change({ isOpen: false });

function sameCard(card: CardNews, before: ShownCard): ShownCard {
  const items = card.items?.map(item => {
    const old = before.items?.find(({ text }) => text === item.text);
    return { ...item, isSent: old?.isSent, isNew: !old };
  });
  const { at, isOpen, order } = before;
  return { ...card, items, at, isOpen, order };
}
export function takeCard(card: CardNews | null) {
  if (!card) return notch.change({ card: null });
  const before = current();
  if (!before || !card.id || before.id !== card.id)
    return notch.change({ card: { ...card, at: Date.now(), isOpen: false } });
  notch.change({ card: sameCard(card, before) });
  setTimeout(() => {
    if (current()?.id !== card.id) return;
    change({ items: current()?.items?.map(item => ({ ...item, isNew: false })) });
  }, NEW_ROWS_MS);
}

function report(gone?: boolean) {
  const card = current();
  if (!card?.id) return;
  const done = (card.items ?? []).map(item => item.done);
  mac().cardState({ id: card.id, done, ...(gone && { gone }) });
}
export function tickItem(place: number) {
  const items = current()?.items?.map((item, at) => (at === place ? { ...item, done: !item.done } : item));
  change({ items });
  report();
}
export function sortTable(column: number) {
  const order = current()?.order;
  const isAgain = order?.column === column;
  change({ order: { column, direction: isAgain && order.direction === 1 ? -1 : 1 } });
}

function ticksOf({ items = [] }: ShownCard) {
  const ticks = items.filter(({ done }) => done !== undefined);
  if (!ticks.length) return '';
  const listOf = (isDone: boolean) =>
    ticks
      .filter(({ done }) => done === isDone)
      .map(({ text }) => text)
      .join('; ') || 'nothing';
  return ` Ticked: ${listOf(true)}. Not ticked: ${listOf(false)}.`;
}
const sendFrom = (card: ShownCard, { send }: CardButton) =>
  mac().cardSend(`${send}\n(From your card "${card.title}".${ticksOf(card)})`);

export function doItem(place: number) {
  const card = current();
  const item = card?.items?.[place];
  if (!card || !item?.do || item.isSent) return;
  sendFrom(card, item.do);
  change({ items: card.items?.map((each, at) => (at === place ? { ...each, isSent: true } : each)) });
}
export function pressAction(place: number) {
  const card = current();
  const action = card?.actions?.[place];
  if (!card || !action || card.sentAction !== undefined) return;
  sendFrom(card, action);
  change({ sentAction: place });
  setTimeout(() => {
    if (current()?.at !== card.at) return;
    report(true);
    notch.change({ card: null });
  }, AFTER_ACTION_MS);
}

function showKept(kept: 'copy' | 'save') {
  change({ kept });
  setTimeout(() => {
    if (current()?.kept === kept) change({ kept: null });
  }, KEPT_MS);
}
export function copyCard(card: ShownCard) {
  mac().copyText(cardAsMarkdown(card, card.order));
  showKept('copy');
}
export async function saveCard(card: ShownCard) {
  const { title: name, table, order } = card;
  const file = table
    ? { name, ext: 'csv', text: tableAsCsv(table, order) }
    : { name, ext: 'md', text: cardAsMarkdown(card, order) };
  await mac()
    .saveCard(file)
    .catch(() => undefined);
  showKept('save');
}
export function talkAboutCard() {
  notch.change({ isHovering: false });
  foldCard();
  startTalk();
}
