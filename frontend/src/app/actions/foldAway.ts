import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';

export const TILES = '[data-page-tile], [data-library-tile]';
const LEAVING_TILE = [
  { opacity: 1, transform: 'none' },
  { opacity: 0, transform: 'scale(.94)', filter: 'blur(4px)' },
];
const leavingRow = (height: number) => [
  { height: `${height}px`, minHeight: 0, opacity: 1 },
  { height: 0, minHeight: 0, paddingBlock: 0, opacity: 0, filter: 'blur(3px)' },
];
const hidingRow = (height: number) => [
  { height: `${height}px`, opacity: 1, transform: 'none' },
  { height: 0, minHeight: 0, paddingBlock: 0, opacity: 0, transform: 'translateY(40px) scale(.9)' },
];

async function play(element: HTMLElement, frames: Keyframe[], duration: number) {
  Object.assign(element.style, { overflow: 'hidden', pointerEvents: 'none' });
  const easing = 'cubic-bezier(.2,0,0,1)';
  await element.animate(frames, { duration, easing }).finished.catch(() => undefined);
  Object.assign(element.style, { overflow: '', pointerEvents: '', display: 'none' });
}

export async function foldAway(element: Element | null) {
  if (!(element instanceof HTMLElement) || !element.isConnected || prefersLessMotion()) return;
  const isTile = element.matches(TILES);
  await play(element, isTile ? LEAVING_TILE : leavingRow(element.offsetHeight), isTile ? 200 : 260);
}

export async function slideDown(element: HTMLElement | null) {
  if (element && !prefersLessMotion()) await play(element, hidingRow(element.offsetHeight), 300);
}

export function unfold(element: Element | null) {
  if (element instanceof HTMLElement) element.style.display = '';
}

export const rowInList = (botId: string) =>
  document.querySelector<HTMLElement>(`#list [data-agent="${CSS.escape(botId)}"]`);
