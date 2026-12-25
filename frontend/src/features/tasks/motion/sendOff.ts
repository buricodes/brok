import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { wait } from '@/lib/wait.ts';
import { boxIn, faceIn, middleOf, rowOf } from './find.ts';
import { bounce, OUT, play } from './play.ts';

const PIECES = 18;

export async function sendOff(page: Element, id: string) {
  const row = rowOf(page, id);
  const tab = page.querySelector('[data-done-tab]')?.closest('button');
  if (!row?.offsetWidth || !tab || prefersLessMotion()) return;
  const face = faceIn(row);
  bounce(face, 24);
  if (face) throwConfetti(page, face);
  crossOut(row.querySelector('[data-task-name]'));
  await wait(700);
  if (!row.isConnected) return;
  await flyInto(page, row, tab);
  play(tab, [{ transform: 'none' }, { transform: 'scale(1.22)', offset: 0.3 }, { transform: 'none' }], {
    duration: 480,
  });
}

const crossOut = (name: Element | null) =>
  name?.animate(
    [
      { backgroundSize: '0 1.5px', opacity: 1 },
      { backgroundSize: '100% 1.5px', opacity: 0.6 },
    ],
    { duration: 420, easing: OUT, fill: 'forwards' },
  );

function flyInto(page: Element, row: Element, tab: Element) {
  const from = middleOf(boxIn(page, row));
  const to = middleOf(boxIn(page, tab));
  const across = to.x - from.x;
  const down = to.y - from.y;
  const flight = row.animate(
    [
      { transform: 'none', opacity: 1, zIndex: 5 },
      {
        transform: `translate(${across * 0.35}px,${down * 0.25 - 14}px) scale(.8)`,
        opacity: 1,
        offset: 0.4,
        zIndex: 5,
      },
      { transform: `translate(${across}px,${down}px) scale(.06)`, opacity: 0.2, zIndex: 5 },
    ],
    { duration: 520, easing: 'cubic-bezier(.5,0,.7,.3)', fill: 'forwards' },
  );
  return flight.finished.catch(() => undefined);
}

function throwConfetti(page: Element, face: Element) {
  const { x, y } = middleOf(boxIn(page, face));
  page.querySelectorAll('[data-confetti]').forEach((piece, place) => {
    const angle = (place / PIECES) * Math.PI * 2;
    const speed = 46 + ((place * 37) % 58);
    const across = Math.cos(angle) * speed;
    const down = Math.sin(angle) * speed - 34;
    play(
      piece,
      [
        { opacity: 1, transform: `translate(${x}px,${y}px) scale(.2)`, easing: 'cubic-bezier(.1,.7,.3,1)' },
        {
          opacity: 1,
          transform: `translate(${x + across}px,${y + down}px) rotate(${place * 50}deg)`,
          offset: 0.42,
          easing: 'cubic-bezier(.5,0,.9,.6)',
        },
        {
          opacity: 0,
          transform: `translate(${x + across * 1.25}px,${y + down + 120}px) rotate(${place * 110}deg) scale(.7)`,
        },
      ],
      { duration: 1050, easing: 'linear', fill: 'none' },
    );
  });
}
