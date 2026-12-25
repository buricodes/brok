import { useLayoutEffect, useRef } from 'react';
import { flyLogo, glide } from './moves.ts';

interface Place {
  x: number;
  y: number;
}
interface Departure {
  id: string;
  picture: HTMLElement;
  from: DOMRect;
}

export function useMovingRows() {
  const box = useRef<HTMLDivElement>(null);
  const places = useRef(new Map<string, Place>());
  const departure = useRef<Departure>(null);

  useLayoutEffect(() => {
    const rows = [...(box.current?.querySelectorAll<HTMLElement>('[data-glide]') ?? [])];
    const now = new Map<string, Place>();
    for (const row of rows) {
      const name = row.dataset.glide ?? '';
      const place = { x: row.offsetLeft, y: row.offsetTop };
      const last = places.current.get(name);
      now.set(name, place);
      if (last && (last.x !== place.x || last.y !== place.y)) glide(row, last.x - place.x, last.y - place.y);
    }
    places.current = now;

    const leaving = departure.current;
    const landing = rows
      .find(row => row.dataset.glide === `app-${leaving?.id}`)
      ?.querySelector<HTMLElement>('[data-logo]');
    if (!leaving || !landing) return;
    departure.current = null;
    flyLogo(leaving.picture, leaving.from, landing);
  });

  return {
    box,
    depart(id: string, row: HTMLElement) {
      const logo = row.querySelector<HTMLElement>('[data-logo]');
      if (!logo) return;
      departure.current = {
        id,
        picture: logo.cloneNode(true) as HTMLElement,
        from: logo.getBoundingClientRect(),
      };
    },
    forget: (id: string) => void places.current.delete(`app-${id}`),
  };
}
