import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import type { WayOut } from './ContextMenus.ts';
import { MENU_WIDTH, type Lean, type Point } from './place.ts';

const EASE_OUT = 'cubic-bezier(.23,1,.32,1)';
const SPRING = 'cubic-bezier(.34,1.45,.5,1)';
const FACE_SPRING = 'cubic-bezier(.34,1.6,.5,1)';
const SPARKS = 7;
const SHOWN = { opacity: 1, transform: 'none', filter: 'blur(0)' };

export const partsOf = (box: HTMLElement) => [
  ...box.querySelectorAll<HTMLElement>('[data-current-page] [role=menuitem]'),
];

function flyingPiece(className: string, { x, y }: Point) {
  const piece = document.createElement('i');
  piece.className = className;
  piece.style.left = `${x}px`;
  piece.style.top = `${y}px`;
  document.body.append(piece);
  return piece;
}

function ring(point: Point) {
  const circle = flyingPiece('context-menu-ring', point);
  const frames = [
    { transform: 'scale(.15)', opacity: 0.95 },
    { transform: 'scale(1)', opacity: 0 },
  ];
  void circle.animate(frames, { duration: 420, easing: EASE_OUT }).finished.finally(() => circle.remove());
}

export function throwSparks(row: HTMLElement, isRisky: boolean) {
  if (prefersLessMotion()) return;
  const mark = (row.firstElementChild ?? row).getBoundingClientRect();
  for (let index = 0; index < SPARKS; index++) {
    const angle = (index / SPARKS) * Math.PI * 2 + 0.3;
    const distance = 15 + (index % 3) * 7;
    const look = isRisky ? 'context-menu-spark bg-menu-spark-risky' : 'context-menu-spark bg-menu-spark';
    const spark = flyingPiece(look, { x: mark.left + 8, y: mark.top + 8 });
    const [x, y] = [Math.cos(angle) * distance, Math.sin(angle) * distance];
    const frames = [
      { transform: 'scale(1)', opacity: 1 },
      { transform: `translate(${x}px,${y}px) scale(.3)`, opacity: 0 },
    ];
    const timing = { duration: 380 + (index % 3) * 60, easing: EASE_OUT };
    void spark.animate(frames, timing).finished.finally(() => spark.remove());
  }
}

function closedShape(height: number, { isLeft, isUp }: Lean) {
  const [rest, side] = [height - 30, MENU_WIDTH - 60];
  return `inset(${isUp ? rest : 0}px ${isLeft ? 0 : side}px ${isUp ? 0 : rest}px ${isLeft ? side : 0}px round 15px)`;
}

export function enterMenu(inner: HTMLElement, box: HTMLElement, point: Point, lean: Lean) {
  if (prefersLessMotion()) return void inner.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 120 });
  inner.animate(
    [
      { opacity: 0, transform: 'scale(.72)' },
      { opacity: 1, offset: 0.3 },
      { opacity: 1, transform: 'scale(1)' },
    ],
    { duration: 300, easing: SPRING },
  );
  const shapes = [closedShape(box.offsetHeight, lean), 'inset(-70px -70px -70px -70px round 60px)'];
  box.animate({ clipPath: shapes }, { duration: 280, easing: EASE_OUT });
  const rows = partsOf(box);
  const hidden = { opacity: 0, transform: `translateY(${lean.isUp ? 9 : -9}px)`, filter: 'blur(3px)' };
  for (const [index, row] of rows.entries()) {
    const turn = lean.isUp ? rows.length - 1 - index : index;
    const delay = Math.min(120, 26 * Math.sqrt(turn * 2));
    for (const part of row.querySelectorAll('[data-part]'))
      part.animate([hidden, SHOWN], { duration: 260, delay, easing: EASE_OUT, fill: 'backwards' });
  }
  inner
    .querySelector('[data-peek]')
    ?.animate([{ transform: 'translateY(28px) rotate(-16deg)' }, { transform: 'none' }], {
      ...{ duration: 460, delay: 70, easing: FACE_SPRING, fill: 'backwards' },
    });
  ring(point);
}

export function leaveMenu(inner: HTMLElement, wayOut: WayOut) {
  if (wayOut === 'replaced' || prefersLessMotion())
    return inner.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 80, fill: 'forwards' }).finished;
  const isChosen = wayOut === 'chosen';
  const gone = isChosen ? { transform: 'scale(.86)', filter: 'blur(4px)' } : { transform: 'scale(.94)' };
  const frames = [
    { opacity: 1, transform: 'scale(1)' },
    { opacity: 0, ...gone },
  ];
  const duration = isChosen ? 170 : 130;
  return inner.animate(frames, { duration, easing: 'ease-out', fill: 'forwards' }).finished;
}

export function turnPage(box: HTMLElement, from: number, way: number, onOldGone: () => void) {
  if (prefersLessMotion()) return onOldGone();
  const [fresh, old] = [box.querySelector('[data-current-page]'), box.querySelector('[data-old-page]')];
  box.animate({ height: [`${from}px`, `${box.offsetHeight}px`] }, { duration: 240, easing: EASE_OUT });
  const gone = { opacity: 0, transform: `translateX(${way * -26}px)`, filter: 'blur(3px)' };
  void old
    ?.animate([{ opacity: 1, transform: 'none' }, gone], {
      ...{ duration: 150, easing: EASE_OUT, fill: 'forwards' },
    })
    .finished.then(onOldGone, onOldGone);
  const coming = { opacity: 0, transform: `translateX(${way * 30}px)`, filter: 'blur(3px)' };
  fresh?.animate([coming, SHOWN], { duration: 240, easing: EASE_OUT });
}

export function askToBeSure(row: HTMLElement) {
  if (prefersLessMotion()) return;
  row
    .querySelector('[data-fill]')
    ?.animate(
      { clipPath: ['inset(0 100% 0 0 round 10px)', 'inset(0 0 0 0 round 10px)'] },
      { duration: 300, easing: EASE_OUT },
    );
  row
    .querySelector('[data-words]')
    ?.animate([{ opacity: 0, transform: 'translateY(6px)', filter: 'blur(3px)' }, SHOWN], {
      ...{ duration: 220, easing: EASE_OUT },
    });
  const shake = [0, -4, 3, -2, 0].map(x => `translateX(${x}px)`);
  row.animate({ transform: shake }, { duration: 280, easing: 'ease-out' });
}

const CHOSEN_MS = 170;
export function showChosen(box: HTMLElement, index: number) {
  if (prefersLessMotion()) return 0;
  const rows = partsOf(box);
  box
    .querySelector('[data-current-page] [data-pill]')
    ?.animate(
      { backgroundColor: ['var(--color-menu-ring)', 'var(--color-menu-pill)'] },
      { duration: 260, easing: 'ease-out' },
    );
  for (const [place, row] of rows.entries())
    if (place !== index)
      row.animate({ opacity: [1, 0.25] }, { duration: 120, fill: 'forwards', easing: 'ease-out' });
  const swell = { transform: ['scale(1)', 'scale(1.035)', 'scale(1)'] };
  rows[index]?.animate(swell, { duration: 200, easing: EASE_OUT });
  return CHOSEN_MS;
}
