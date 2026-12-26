import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { wait } from '@/lib/wait.ts';
import { OUT } from './play.ts';

const NOTHING_TO_UNDO = () => undefined;

export async function pressAnswer(pressed: Element) {
  const row = pressed.closest('[data-asking]');
  if (!row || prefersLessMotion()) return NOTHING_TO_UNDO;
  const animations: Animation[] = [];
  const keep = (element: Element, steps: Keyframe[], duration: number) =>
    animations.push(element.animate(steps, { duration, easing: OUT, fill: 'forwards' }));

  for (const button of row.querySelectorAll('[data-answers] button')) {
    if (button === pressed) {
      const chosen = {
        transform: 'scale(1.06)',
        background: 'var(--color-pink-soft)',
        color: 'var(--color-page)',
      };
      keep(button, [{ transform: 'scale(.92)' }, chosen], 240);
    } else keep(button, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.9)' }], 160);
  }
  const words = row.querySelector('p');
  if (words) {
    const gone = { opacity: 0, filter: 'blur(4px)' };
    keep(words, [{ opacity: 1, filter: 'blur(0)' }, gone], 240);
  }
  await wait(260);
  return () => animations.forEach(animation => animation.cancel());
}
