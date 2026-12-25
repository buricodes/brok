import type { CSSProperties } from 'react';
import type { ReadyFilm } from '@shared/film.ts';
import { cn } from '@/lib/cn.ts';
import { partAt, shareOfPart } from './filmTimes.ts';

const MOST_COLUMNS = 4;

interface FilmPartsProps {
  film: ReadyFilm;
  seconds: number;
  onOpen: (from: number) => void;
}

export function FilmParts({ film, seconds, onOpen }: FilmPartsProps) {
  const current = partAt(film, seconds);
  const columns = { '--columns': Math.min(MOST_COLUMNS, film.parts.length) } as CSSProperties;
  return (
    <div
      role="group"
      aria-label="Parts of the film"
      style={columns}
      className="mt-10 grid grid-cols-[repeat(min(2,var(--columns)),minmax(0,1fr))] gap-x-8 gap-y-4 wide:grid-cols-[repeat(var(--columns),minmax(0,1fr))]"
    >
      {film.parts.map(({ title, from }, place) => (
        <button
          key={place}
          type="button"
          onClick={() => onOpen(from)}
          className={cn(
            'relative min-h-44 pt-10 pb-4 text-start wrap-anywhere transition-[color] duration-160 ease-[ease] hover:text-text',
            'before:absolute before:inset-x-0 before:top-0 before:h-3 before:rounded-mark before:bg-segment',
            place === current ? 'text-text' : 'text-text-soft',
          )}
        >
          <i
            style={{ transform: `scaleX(${shareOfPart(film, place, seconds).toFixed(3)})` }}
            className="absolute inset-x-0 top-0 h-3 origin-left rounded-mark bg-pink"
          />
          {title}
        </button>
      ))}
    </div>
  );
}
