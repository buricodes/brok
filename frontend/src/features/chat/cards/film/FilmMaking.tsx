import type { RefObject } from 'react';
import type { FilmInMaking } from '@shared/film.ts';
import { cn } from '@/lib/cn.ts';
import { useStore } from '@/lib/Store.ts';
import type { ChatAround } from '../../chat.ts';
import { FILM_FRAME } from './FilmScreen.tsx';
import { FilmSteps } from './FilmSteps.tsx';
import type { FilmView } from './FilmView.ts';
import { FilmHint } from './pieces.tsx';
import { useLivePicture } from './useLivePicture.ts';

interface FilmMakingProps {
  film: FilmInMaking;
  view: FilmView;
  around: ChatAround;
}

function wordsFor({ status, turn, parts, at }: FilmInMaking, { bot, isLive }: ChatAround) {
  if (status === 'filming')
    return {
      title: `${bot.name} tries it from start to finish${turn > 1 ? ' again' : ''}`,
      line: 'You get the film when every step works.',
    };
  if (isLive)
    return {
      title: `${bot.name} is fixing something first`,
      line: 'You only get a film of something that works.',
    };
  return { title: 'There is no film this time', line: `It stopped at “${parts[at]?.title}”.` };
}

export function FilmMaking({ film, view, around }: FilmMakingProps) {
  const isStopped = film.status === 'stopped';
  const { hasPicture } = useStore(view);
  const canvas = useLivePicture(around.bot.id, view, !isStopped);
  const { title, line } = wordsFor(film, around);
  return (
    <>
      <h4 role="status" className="m-0 mt-4 text-film-title font-semibold tracking-helper text-pretty">
        {title}
      </h4>
      <FilmHint>{line}</FilmHint>
      <div className="mt-12 grid items-start gap-14 wide:grid-cols-film-making wide:gap-26">
        {(!isStopped || hasPicture) && <LivePicture film={film} canvas={canvas} />}
        <FilmSteps film={film} />
      </div>
    </>
  );
}

interface LivePictureProps {
  film: FilmInMaking;
  canvas: RefObject<HTMLCanvasElement | null>;
}

const LivePicture = ({ film, canvas }: LivePictureProps) => (
  <div>
    <div
      className={cn(
        FILM_FRAME,
        'aspect-1280/800 rounded-field transition-[filter] duration-300 ease-[ease]',
        film.status === 'stopped' && 'brightness-60 saturate-20',
      )}
    >
      <canvas ref={canvas} width={640} height={400} aria-hidden="true" className="block size-full" />
    </div>
    <p className="m-0 mt-9 flex items-center gap-9 text-small text-text-soft">
      <i
        className={cn(
          'size-9 flex-none rounded-half bg-pink',
          film.status === 'filming' && 'motion-safe:animate-film-pulse',
        )}
      />
      {recordingWords(film)}
    </p>
  </div>
);

function recordingWords({ status, turn }: FilmInMaking) {
  if (status === 'stopped') return 'Stopped';
  return turn > 1 ? `Filming, try ${turn}` : 'Filming';
}
