import type { MapDay } from '@shared/pageMaps.ts';
import type { Given } from '../types.ts';
import { make } from './build.ts';
import { drawDay } from './drawDay.ts';

function drawEveryDay(holder: Element, days: MapDay[], pictures: string) {
  for (const day of days) {
    const { element, fit } = drawDay(day, pictures);
    if (days.length > 1) holder.append(make('h3', {}, day.name));
    holder.append(element);
    fit();
  }
}

function drawSwitch(holder: Element, days: MapDay[], pictures: string) {
  let refit = () => {};
  const room = make('div');
  const buttons = days.map(({ name }) => make('button', { type: 'button' }, name));
  function show(chosen: number) {
    const day = days[chosen];
    if (!day) return;
    const { element, fit } = drawDay(day, pictures);
    room.replaceChildren(element);
    buttons.forEach((button, place) => button.setAttribute('aria-pressed', String(place === chosen)));
    refit = fit;
    fit();
  }
  buttons.forEach((button, place) => button.addEventListener('click', () => show(place)));
  if (days.length > 1)
    holder.append(make('div', { class: 'bm-days', role: 'group', 'aria-label': 'Day' }, ...buttons));
  holder.append(room);
  show(0);
  new ResizeObserver(() => refit()).observe(room);
}

export function drawMaps({ maps = {}, pictures = '', isPrint }: Given) {
  for (const place of document.querySelectorAll<HTMLElement>('[data-map]')) {
    const days = maps[place.dataset['map'] ?? ''];
    if (!days?.length) continue;
    const holder = make('div', { class: 'bm' });
    place.replaceChildren(holder);
    if (isPrint) drawEveryDay(holder, days, pictures);
    else drawSwitch(holder, days, pictures);
  }
}
