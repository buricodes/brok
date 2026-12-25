import { db, now, save } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import { readNumbers } from '../browser/index.ts';
import * as Cards from '../cards.ts';
import type { Item, PostedEntry } from '../types.ts';
import { computerPort } from './port.ts';
import { NUMBERS_AFTER } from './times.ts';

export function usualViews(log: Pick<PostedEntry, 'views'>[]) {
  const views = log
    .map(entry => entry.views || 0)
    .filter(Boolean)
    .sort((a, b) => a - b);
  return views.length >= 4 ? views[views.length >> 1]! : 0;
}

export async function collectNumbers(agentId: string, cardId: string, item: Item) {
  const agent = db.agents[agentId]!;
  const [postId] = item.ids as [string, ...string[]];
  const port = await computerPort(agentId);
  const numbers = port ? await readNumbers(port, agent.xHandle, postId).catch(() => null) : null;
  if (!numbers) {
    const looks = (item.looks || 0) + 1;
    return Cards.updateItem(
      agentId,
      cardId,
      item.id,
      looks > 2 ? { looks, stats: { none: true } } : { looks },
    );
  }
  const usual = usualViews((agent.xLog || []).filter(entry => entry.id !== postId));
  const entry = (agent.xLog || []).find(each => each.id === postId);
  if (entry && !numbers.gone) {
    Object.assign(entry, { views: numbers.views || 0, likes: numbers.likes || 0 });
    save();
  }
  const didWell = !!usual && numbers.views! >= usual * 1.5;
  Cards.updateItem(agentId, cardId, item.id, { stats: { ...numbers, at: now(), well: didWell } });
  if (numbers.gone) return;
  const words = Cards.oneLine(item.posts[0]!.text, 120);
  const compared = usual ? `; the usual is about ${usual} views` : '';
  Cards.tell(
    agentId,
    `an hour after posting, "${words}" (${item.url}) has ${numbers.views ?? 'unknown'} views, ${numbers.likes ?? 0} likes and ${numbers.replies ?? 0} replies${compared}. Use this for the next suggestions.`,
  );
}

export const wantsNumbers = (agentId: string, item: Item) =>
  item.status === 'posted' &&
  !item.stats &&
  item.ids?.length &&
  item.postedAt! + NUMBERS_AFTER * (1 + (item.looks || 0)) < now() &&
  !Transcript.isLive(agentId);
