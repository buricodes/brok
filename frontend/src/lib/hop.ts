import { prefersLessMotion } from './prefersLessMotion.ts';

const STEPS = [
  { transform: 'none' },
  { transform: 'translateY(-7px) rotate(-7deg)', offset: 0.35 },
  { transform: 'translateY(1px) rotate(3deg)', offset: 0.7 },
  { transform: 'none' },
];

export function hop(element: Element | null) {
  if (!prefersLessMotion()) element?.animate(STEPS, { duration: 420, easing: 'cubic-bezier(.23,1,.32,1)' });
}
