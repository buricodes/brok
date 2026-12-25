import type { PendingItem } from '@shared/notch.ts';
import { tell } from '../state/post.ts';
import { notch } from '../state/NotchStore.ts';
import { openApp } from '../state/actions.ts';
import { forgetAsk, hushPop } from '../news/popping.ts';
import { refreshNews } from '../news/refreshNews.ts';

const FLASH_MS = 3500;

const MIDDLES: Record<string, [string, string]> = {
  approval: ['wants your', 'OK'],
  memory: ['wants to', 'remember this'],
  question: ['has a', 'question'],
  form: ['needs some', 'details'],
  secret: ['needs a', 'secret'],
  app: ['would like', 'an app'],
};
const QUESTION: [string, string] = ['has a', 'question'];

export const titleParts = ({ kind }: PendingItem) => MIDDLES[kind] ?? QUESTION;
export const isYesOrNo = ({ kind }: PendingItem) => kind === 'approval' || kind === 'memory';

export async function answerAsk(item: PendingItem, isYes: boolean) {
  if (!isYesOrNo(item)) return;
  hushPop(item.id);
  const { id, kind, requestId } = item;
  await (kind === 'memory'
    ? tell('/brok/memory', { id, keep: isYes })
    : tell('/brok/approve', { requestId, resolution: isYes ? 1 : 2 }));
  const pending = notch.state.pending.filter(each => each.id !== id);
  notch.change({ pending, attentionUntil: 0 });
  forgetAsk(id);
  void refreshNews();
}

export async function pressAnswer(item: PendingItem, isYes: boolean) {
  await answerAsk(item, isYes);
  const isMemory = item.kind === 'memory';
  if (isYes) notch.flash(isMemory ? 'Kept' : 'Allowed', FLASH_MS);
  else notch.flash(isMemory ? 'Discarded' : 'Denied', FLASH_MS);
}

export function openAsk({ botId }: PendingItem) {
  notch.change({ attentionUntil: 0 });
  openApp({ bot: botId });
}

export function askLater() {
  notch.change({ attentionUntil: 0, isAskedLater: true });
  hushPop();
}
