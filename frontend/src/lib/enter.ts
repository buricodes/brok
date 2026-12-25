import { prefersLessMotion } from './prefersLessMotion.ts';

const RISE = 6;
const latest = new WeakMap<Element, Animation>();

export function enter(element: Element | null) {
  if (!element) return;
  latest.get(element)?.cancel();
  const start = prefersLessMotion() ? 'none' : `translateY(${RISE}px)`;
  const frames = [
    { opacity: 0, transform: start },
    { opacity: 1, transform: 'none' },
  ];
  latest.set(element, element.animate(frames, { duration: 220, easing: 'cubic-bezier(.23,1,.32,1)' }));
}
