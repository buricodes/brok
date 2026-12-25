import type { FilmInMaking } from '@shared/film.ts';
import { cn } from '@/lib/cn.ts';

type StepState = 'done' | 'now' | 'failed' | 'next';

const MARKS: Record<Exclude<StepState, 'done'>, string> = {
  now: 'shadow-film-now motion-safe:animate-film-pulse',
  failed: 'bg-amber',
  next: 'shadow-film-next',
};

function stateOf(place: number, { at, status }: FilmInMaking): StepState {
  if (place < at) return 'done';
  if (place > at) return 'next';
  return status === 'stopped' ? 'failed' : 'now';
}

export const FilmSteps = ({ film }: { film: FilmInMaking }) => (
  <ol className="m-0 list-none p-0">
    {film.parts.map(({ title }, place) => {
      const state = stateOf(place, film);
      return (
        <li
          key={place}
          className={cn(
            'flex items-start gap-12 py-7 text-control transition-[color] duration-220 ease-[ease]',
            state === 'next' ? 'text-text-quiet' : 'text-text',
          )}
        >
          {state === 'done' ? (
            <Tick />
          ) : (
            <i className={cn('mt-2 size-16 flex-none rounded-half', MARKS[state])} />
          )}
          <span>
            {title}
            {state === 'failed' && (
              <small className="block text-note wrap-anywhere text-amber">{film.why}</small>
            )}
          </span>
        </li>
      );
    })}
  </ol>
);

const Tick = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    strokeWidth="2.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="mt-2 size-16 flex-none stroke-film-done motion-safe:animate-film-tick"
  >
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
