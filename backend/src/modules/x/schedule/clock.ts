import { db, now } from '../../../lib/store.ts';
import { Attention } from '../../approvals/index.ts';
import * as Cards from '../cards.ts';
import type { Item } from '../types.ts';
import { collectNumbers, wantsNumbers } from './numbers.ts';
import { enqueue, isQueued } from './posting.ts';
import { GAP, HOUR, MINUTE, TICK } from './times.ts';

const LATEST_REPLY = 20 * MINUTE;
const LATEST_POST = 2 * HOUR;

const clock = (time: number) =>
  new Date(time).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function missedItsTime(agentId: string, cardId: string, item: Item) {
  const text = `Brok was not running at ${clock(item.at!)}, so it did not go out.`;
  Cards.updateItem(agentId, cardId, item.id, { status: 'edit', fault: { why: 'late', text } });
  Attention.pushAlert({
    botId: agentId,
    botName: db.agents[agentId]!.name,
    title: 'Your post did not go out',
    message: text,
    level: 'attention',
  });
}

const isDue = (item: Item) => item.status === 'later' && item.at! <= now();

async function tick() {
  for (const { agentId, cardId, item } of Cards.activeItems()) {
    if (isDue(item)) {
      const tooLate = now() - item.at! > (item.to ? LATEST_REPLY : LATEST_POST);
      const tooSoon = (db.agents[agentId]!.xLast || 0) + GAP > now();
      if (tooLate) missedItsTime(agentId, cardId, item);
      else if (!tooSoon && !isQueued(item.id)) await enqueue(agentId, cardId, item.id);
    } else if (wantsNumbers(agentId, item)) await collectNumbers(agentId, cardId, item);
  }
}

let ticking = false;
export function startClock() {
  setInterval(async () => {
    if (ticking) return;
    ticking = true;
    try {
      await tick();
    } catch (error) {
      console.error('x tick', (error as Error).message);
    } finally {
      ticking = false;
    }
  }, TICK).unref();
}
