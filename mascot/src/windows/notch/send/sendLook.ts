import type { Look } from '../frame/look.ts';
import type { NotchState } from '../state/types.ts';

export const TILE_WIDTH = 84;
const MOST_IN_ROW = 7;
const LEAST_IN_ROW = 4;
const CLOSED_HEIGHT = 32;

export const columnsFor = (count: number) => Math.min(MOST_IN_ROW, Math.max(LEAST_IN_ROW, count));

export function sendLook({ send, news }: NotchState): Look {
  if (send?.mode === 'drop')
    return { width: columnsFor(news.bots.length) * TILE_WIDTH + 56, radius: 28, shadow: 0.6 };
  if (send?.mode === 'card') {
    const height = Math.max(CLOSED_HEIGHT + 60, send.height + 30);
    return { width: 460, height, radius: 28, shadow: 0.6 };
  }
  return { width: 380, radius: 26, shadow: 0.5 };
}
