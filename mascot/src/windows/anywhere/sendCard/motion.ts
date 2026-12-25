import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';

const OUT = 'cubic-bezier(.23,1,.32,1)';
const SPRING = 'cubic-bezier(.34,1.45,.5,1)';
const LAST_STAGGERED = 8;

async function animate(element: Element, frames: Keyframe[], options: KeyframeAnimationOptions) {
  if (prefersLessMotion()) return;
  await element
    .animate(frames, { easing: OUT, fill: 'backwards', ...options })
    .finished.catch(() => undefined);
}

export function enterCard(form: HTMLElement, isInNotch: boolean) {
  if (isInNotch)
    void animate(
      form,
      [
        { opacity: 0, filter: 'blur(4px)' },
        { opacity: 1, filter: 'none' },
      ],
      {
        duration: 220,
        delay: 160,
      },
    );
  else
    void animate(
      form,
      [
        { opacity: 0, transform: 'scale(.86)' },
        { opacity: 1, transform: 'none' },
      ],
      {
        duration: 300,
        easing: SPRING,
      },
    );
  form.querySelectorAll('.bots .kf').forEach((face, index) =>
    animate(face, [{ transform: 'translateY(14px) scale(.6)' }, { transform: 'none' }], {
      duration: 340,
      delay: 60 + Math.min(index, LAST_STAGGERED) * 28,
      easing: SPRING,
    }),
  );
}

export const arriveName = (name: Element) =>
  animate(
    name,
    [
      { opacity: 0, transform: 'translateY(9px)', filter: 'blur(3px)' },
      { opacity: 1, transform: 'none', filter: 'none' },
    ],
    { duration: 260 },
  );

export const hopFace = (face: Element) =>
  animate(
    face,
    [
      { transform: 'none' },
      { transform: 'translateY(-9px) scale(.94,1.08)' },
      { transform: 'scale(1.08,.92)' },
      { transform: 'none' },
    ],
    { duration: 420 },
  );

const gulp = (face: Element) =>
  animate(
    face,
    [
      { transform: 'none' },
      { transform: 'scale(1.3,.78)' },
      { transform: 'translateY(-7px) scale(.9,1.16)' },
      { transform: 'none' },
    ],
    { duration: 340 },
  );

export async function flyToBot(form: HTMLElement, botId: string) {
  const thing = form.querySelector('.it > :first-child');
  const face = form.querySelector(`[data-bot="${CSS.escape(botId)}"] .kf`);
  if (!thing || !face) return;
  const from = thing.getBoundingClientRect();
  const to = face.getBoundingClientRect();
  const across = to.x + to.width / 2 - from.x - from.width / 2;
  const down = to.y + to.height / 2 - from.y - from.height / 2;
  const nearly = `translate(${across * 0.8}px,${down - 26}px) scale(.42) rotate(-8deg)`;
  await animate(
    thing,
    [
      { transform: 'none', opacity: 1 },
      { transform: nearly, opacity: 1, offset: 0.72 },
      { transform: `translate(${across}px,${down}px) scale(.06)`, opacity: 0.4 },
    ],
    { duration: 420, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' },
  );
  await gulp(face);
}

export const stopFlight = (form: HTMLElement) =>
  form.getAnimations({ subtree: true }).forEach(animation => animation.cancel());
