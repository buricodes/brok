import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';

const EASE_OUT = 'cubic-bezier(.23,1,.32,1)';
const EASE_GLIDE = 'cubic-bezier(.2,0,0,1)';

function move(element: Element | null, frames: Keyframe[], options: KeyframeAnimationOptions) {
  return element && !prefersLessMotion() ? element.animate(frames, options) : undefined;
}

export const shake = (element: Element | null) =>
  move(
    element,
    [
      { transform: 'none' },
      { transform: 'translateX(-7px)' },
      { transform: 'translateX(6px)' },
      { transform: 'translateX(-4px)' },
      { transform: 'none' },
    ],
    { duration: 300, easing: 'ease-out' },
  );

export function foldAway(row: HTMLElement) {
  const height = `${row.offsetHeight}px`;
  return move(
    row,
    [
      { height, opacity: 1, filter: 'grayscale(0)' },
      { height, opacity: 0.35, filter: 'grayscale(1) blur(1px)', offset: 0.45 },
      { height: 0, minHeight: 0, opacity: 0, filter: 'grayscale(1) blur(3px)' },
    ],
    { duration: 320, easing: EASE_OUT },
  )?.finished;
}

export const glide = (element: Element, x: number, y: number) =>
  move(element, [{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], {
    duration: 320,
    easing: EASE_GLIDE,
  });

export function flyLogo(picture: HTMLElement, from: DOMRect, to: HTMLElement) {
  const mark = to.closest<HTMLElement>('[data-mark]');
  const row = to.closest<HTMLElement>('[data-glide]');
  if (prefersLessMotion() || !mark || !row) return;
  const place = mark.getBoundingClientRect();
  const lift = new DOMMatrix(getComputedStyle(row).transform).m42;
  const width = to.offsetWidth;
  const left = place.left + (place.width - width) / 2;
  const top = place.top - lift + (place.height - to.offsetHeight) / 2;
  if (!width || top < 0) return;

  const ghost = document.createElement('div');
  Object.assign(ghost.style, {
    position: 'fixed',
    zIndex: 200,
    pointerEvents: 'none',
    transformOrigin: '0 0',
    willChange: 'transform',
    left: `${from.left}px`,
    top: `${from.top}px`,
  });
  ghost.append(picture);
  document.body.append(ghost);

  const x = left - from.left;
  const y = top - from.top;
  const scale = width / from.width;
  const options = { duration: 520, easing: EASE_GLIDE };
  to.animate([{ opacity: 0 }, { opacity: 0 }], { duration: options.duration });
  const flight = ghost.animate(
    [
      { transform: 'none' },
      {
        transform: `translate(${x * 0.35}px,${y * 0.55 - 26}px) scale(${scale * 1.35}) rotate(-6deg)`,
        offset: 0.45,
      },
      { transform: `translate(${x}px,${y}px) scale(${scale})` },
    ],
    options,
  );
  const land = () => ghost.remove();
  flight.finished.then(land, land);
}
