import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';

const EASE_OUT = 'cubic-bezier(.23,1,.32,1)';
export const EASE_TRAVEL = 'cubic-bezier(.77,0,.175,1)';

const HOP = [
  { transform: 'translateY(170px) scale(.7,1.25)', opacity: 0, offset: 0 },
  { transform: 'translateY(-34px) scale(.95,1.07)', opacity: 1, offset: 0.5 },
  { transform: 'translateY(0) scale(1.13,.86)', offset: 0.72 },
  { transform: 'translateY(-7px) scale(.98,1.03)', offset: 0.87 },
  { transform: 'none', offset: 1 },
];
const POP = [
  { transform: 'scale(.3)', opacity: 0 },
  { transform: 'scale(1.2)', opacity: 1, offset: 0.6 },
  { transform: 'none' },
];

export function move(
  element: Element | null,
  steps: Keyframe[],
  duration: number,
  delay = 0,
  easing = EASE_OUT,
) {
  if (element && !prefersLessMotion()) element.animate(steps, { duration, delay, easing, fill: 'backwards' });
}

export const swapIn = (element: Element | null) =>
  move(element, [{ opacity: 0, transform: 'translateY(5px)', filter: 'blur(3px)' }, {}], 280);

export function enter(root: Element) {
  const all = (kind: string) => root.querySelectorAll(`[data-in=${kind}]`);
  all('rise').forEach((element, place) =>
    move(
      element,
      [{ transform: 'translateY(112%) rotate(4deg)' }, { transform: 'none' }],
      760,
      40 + place * 95,
    ),
  );
  let delay = 260;
  let gap = 105;
  for (const element of all('hop')) {
    move(element, HOP, 820, delay, 'ease-out');
    delay += gap;
    gap *= 0.86;
  }
  delay = 180;
  gap = 60;
  for (const element of all('row')) {
    move(element, [{ opacity: 0, transform: 'translateY(14px)' }, {}], 380, delay);
    delay += gap;
    gap *= 0.85;
  }
  all('fade').forEach(element => move(element, [{ opacity: 0 }, {}], 420, 520));
}

export function drawScene(root: Element) {
  root
    .querySelectorAll('[data-scene=line]')
    .forEach((element, place) =>
      move(element, [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], 900, place * 140, EASE_TRAVEL),
    );
  root
    .querySelectorAll('[data-scene=pop]')
    .forEach((element, place) => move(element, POP, 420, 420 + place * 60));
  root.querySelectorAll('[data-scene=words]').forEach(swapIn);
}
