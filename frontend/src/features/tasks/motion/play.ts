import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';

export const OUT = 'cubic-bezier(.23,1,.32,1)';
export const SLIDE = 'cubic-bezier(.2,0,0,1)';
export const SPRING =
  'linear(0,.009,.035 2.1%,.141,.281 6.7%,.723 12.9%,.938 16.7%,1.017,1.077,1.121,1.149 24.3%,1.163,1.154 29.9%,1.129 32.8%,1.051 39.6%,1.017 43.1%,.991,.977 51%,.974 53.8%,.997 69.8%,1.003 76.9%,1)';

const REST = { opacity: 1, transform: 'none' };
const MOST_AT_ONCE = 26;

export async function play(
  element: Element | null | undefined,
  steps: Keyframe[],
  timing: KeyframeAnimationOptions = {},
) {
  if (!element || prefersLessMotion()) return;
  const animation = element.animate(steps, { duration: 400, easing: OUT, fill: 'backwards', ...timing });
  await animation.finished.catch(() => undefined);
}

export const comeIn = (element: Element | null | undefined, from: string, timing: KeyframeAnimationOptions) =>
  play(element, [{ opacity: 0, transform: from }, REST], timing);

export function comeInTogether(elements: Iterable<Element>, across: number, down: number, gap: number) {
  [...elements]
    .slice(0, MOST_AT_ONCE)
    .forEach((element, place) =>
      comeIn(element, `translate(${across}px,${down}px)`, { duration: 460, delay: place * gap }),
    );
}

export const bounce = (element: Element | null | undefined, height = 14, delay = 0) =>
  play(
    element,
    [
      { transform: 'none', easing: 'ease-out' },
      { transform: 'translateY(2px) scale(1.14,.82)', offset: 0.18, easing: 'cubic-bezier(.2,.7,.3,1)' },
      {
        transform: `translateY(-${height}px) scale(.92,1.1) rotate(-7deg)`,
        offset: 0.48,
        easing: 'cubic-bezier(.6,0,.9,.4)',
      },
      { transform: 'translateY(0) scale(1.12,.86)', offset: 0.76, easing: 'ease-out' },
      { transform: 'none' },
    ],
    { duration: 560, easing: 'linear', delay },
  );

export const shake = (element: Element | null | undefined) =>
  play(
    element,
    [0, -7, 7, -4, 4, 0].map(across => ({ transform: `translateX(${across}px)` })),
    { duration: 320, easing: 'ease-in-out' },
  );

export const wave = (element: Element | null | undefined) =>
  play(
    element,
    [0, -13, 11, -9, 6, 0].map(turn => ({
      transform: `rotate(${turn}deg) translateY(${turn ? -3 : 0}px)`,
    })),
    { duration: 620, easing: 'ease-in-out' },
  );
