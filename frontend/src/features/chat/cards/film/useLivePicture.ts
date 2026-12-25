import { useEffect, useRef } from 'react';
import { pictureFromBrok } from '@/lib/api.ts';
import type { FilmView } from './FilmView.ts';

const EVERY_MS = 400;

export function useLivePicture(botId: string, view: FilmView, isFilming: boolean) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!isFilming) return;
    async function draw() {
      const place = canvas.current;
      if (!place?.checkVisibility() || document.hidden) return;
      const file = await pictureFromBrok(`/brok/app/film-live?agent=${encodeURIComponent(botId)}`);
      const picture = file && (await createImageBitmap(file).catch(() => null));
      if (!picture) return;
      if (!view.state.hasPicture) view.change({ hasPicture: true });
      place.getContext('2d')?.drawImage(picture, 0, 0, place.width, place.height);
      picture.close();
    }
    const timer = setInterval(() => void draw(), EVERY_MS);
    return () => clearInterval(timer);
  }, [botId, view, isFilming]);

  return canvas;
}
