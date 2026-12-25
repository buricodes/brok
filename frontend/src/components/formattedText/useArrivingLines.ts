import { use, useLayoutEffect, useRef } from 'react';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { ArrivalsContext } from './Arrivals.ts';

const MOST_MOVING = 40;
const COME_IN = [
  { opacity: 0, transform: 'translateX(-6px)' },
  { opacity: 1, transform: 'none' },
];

export function useArrivingLines(count: number) {
  const lines = useRef<HTMLElement>(null);
  const shown = useRef(0);
  const arrivals = use(ArrivalsContext);
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = count;
    if (arrivals.isQuiet || prefersLessMotion() || !lines.current) return;
    [...lines.current.children].slice(before, before + MOST_MOVING).forEach((line, place) =>
      line.animate(COME_IN, {
        duration: 240,
        delay: place * 22,
        easing: 'cubic-bezier(.23,1,.32,1)',
        fill: 'backwards',
      }),
    );
  }, [count, arrivals]);
  return lines;
}
