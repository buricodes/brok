import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';

const TIMING = { duration: 280, easing: 'cubic-bezier(.23,1,.32,1)' };

export async function foldAway(row: HTMLElement | null) {
  if (!row || prefersLessMotion()) return;
  const steps = [
    { height: `${row.offsetHeight}px`, opacity: 1 },
    { height: 0, opacity: 0, filter: 'blur(3px)' },
  ];
  await row.animate(steps, TIMING).finished.catch(() => undefined);
}
