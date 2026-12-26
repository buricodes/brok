import type { TalkNews } from '@shared/talks.ts';
import { notch } from '../state/NotchStore.ts';
import type { NotchState } from '../state/types.ts';

const SHOWN_MS = 2000;

let lastId = 0;

export const swapNow = ({ swap, time }: Pick<NotchState, 'swap' | 'time'>) =>
  swap && time < swap.until ? swap.text : '';

export function takeSwap(changed: TalkNews['changed']) {
  if (!changed || changed.id <= lastId) return;
  lastId = changed.id;
  notch.change({ swap: { text: changed.text, until: Date.now() + SHOWN_MS } });
  setTimeout(notch.tick, SHOWN_MS + 20);
}
