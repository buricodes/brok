import { bounce, comeIn, play, SLIDE } from './play.ts';
import { allGliding, faceIn } from './find.ts';

export type Places = Map<string, number>;

const PAGE = 'var(--color-page)';
const LIFTED = 'var(--color-lifted)';

const nameOf = (row: HTMLElement) => row.dataset.glide ?? '';

export const placesOf = (page: Element): Places =>
  new Map([...allGliding(page)].map(row => [nameOf(row), row.offsetTop]));

export function glide(page: Element, places: Places, moved: Set<string>, landing: string | null) {
  let gliding = 0;
  for (const row of allGliding(page)) {
    const name = nameOf(row);
    if (name === landing) continue;
    const place = places.get(name);
    if (place === undefined) comeIn(row, 'translateY(-14px) scale(.98)', { duration: 420, delay: 60 });
    else if (place !== row.offsetTop && moved.has(name)) carryOver(row, place - row.offsetTop);
    else if (place !== row.offsetTop) slide(row, place - row.offsetTop, gliding++);
  }
}

const slide = (row: Element, distance: number, order: number) =>
  play(row, [{ transform: `translateY(${distance}px)` }, { transform: 'none' }], {
    duration: 480,
    easing: SLIDE,
    delay: Math.min(order * 22, 160),
  });

function carryOver(row: Element, distance: number) {
  const above = { zIndex: 5, borderRadius: '14px' };
  const aside = distance > 0 ? 26 : -18;
  play(
    row,
    [
      { ...above, background: PAGE, transform: `translateY(${distance}px)` },
      {
        ...above,
        background: LIFTED,
        transform: `translateY(${distance * 0.5}px) translateX(${aside}px) scale(1.035)`,
        offset: 0.42,
      },
      { ...above, background: PAGE, transform: 'none' },
    ],
    { duration: 620, easing: SLIDE },
  );
  bounce(faceIn(row), 16, 430);
}
