import { now } from '../../../lib/store.ts';
import * as Cards from '../cards.ts';
import { enqueue } from './posting.ts';
import { countToday, MOST_A_DAY, nextSlot, UNDO_TIME } from './times.ts';

const undoTimers = new Map<string, NodeJS.Timeout>();

export function plan(agentId: string, cardId: string, itemId: string, at: number) {
  Cards.updateItem(agentId, cardId, itemId, { status: 'later', at, planned: true, fault: null });
}

export function start(agentId: string, cardId: string, itemId: string, at?: number) {
  if (countToday(agentId) >= MOST_A_DAY)
    throw new Error(
      `That is ${MOST_A_DAY} posts in a day. More than that looks like spam to X, so carry on tomorrow.`,
    );
  if (at) return plan(agentId, cardId, itemId, at);
  const slot = nextSlot(agentId);
  if (slot > now())
    return Cards.updateItem(agentId, cardId, itemId, {
      status: 'later',
      at: slot,
      planned: false,
      fault: null,
    });
  Cards.updateItem(agentId, cardId, itemId, {
    status: 'wait',
    at: now() + UNDO_TIME,
    waitMs: UNDO_TIME,
    planned: false,
    fault: null,
  });
  undoTimers.set(
    itemId,
    setTimeout(() => {
      undoTimers.delete(itemId);
      enqueue(agentId, cardId, itemId);
    }, UNDO_TIME),
  );
}

export function cancel(agentId: string, cardId: string, itemId: string) {
  clearTimeout(undoTimers.get(itemId));
  undoTimers.delete(itemId);
  Cards.updateItem(agentId, cardId, itemId, { status: 'edit', fault: null });
}

export function cancelAll(agentId: string) {
  for (const { cardId, item } of Cards.activeItems(agentId))
    if (['wait', 'later'].includes(item.status)) cancel(agentId, cardId, item.id);
}
