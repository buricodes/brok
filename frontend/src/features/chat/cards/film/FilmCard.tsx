import type { CardProps } from '../Card.tsx';
import { FilmMaking } from './FilmMaking.tsx';
import { filmViewOf } from './FilmView.ts';
import { FinishedFilm } from './FinishedFilm.tsx';

export function FilmCard({ row, around }: CardProps) {
  const film = row.b.message?.film;
  if (!film) return null;
  const view = filmViewOf(row.id);
  return (
    <div className="flex items-start gap-12 pt-10 pb-2">
      <div className="max-w-film min-w-0 flex-1">
        {film.status === 'ready' ? (
          <FinishedFilm rowId={row.id} film={film} view={view} around={around} />
        ) : (
          <FilmMaking film={film} view={view} around={around} />
        )}
      </div>
    </div>
  );
}
