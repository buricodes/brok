import type { RefObject } from 'react';
import type { ReadyFilm } from '@shared/film.ts';
import { cn } from '@/lib/cn.ts';
import { fileAddress } from '@/lib/fileAddress.ts';
import type { FilmViewState } from './FilmView.ts';
import { isInSight } from './filmTimes.ts';
import type { FilmPlayer } from './useFilmPlayer.ts';

export const FILM_FRAME =
  'relative overflow-hidden bg-black outline-1 -outline-offset-1 outline-track outline-solid';

interface FilmScreenProps {
  screen: RefObject<HTMLVideoElement | null>;
  film: ReadyFilm;
  look: FilmViewState;
  player: FilmPlayer;
  botName: string;
}

export function FilmScreen({ screen, film, look, player, botName }: FilmScreenProps) {
  const isPointing = look.mode === 'point';
  const address = fileAddress(film.file);
  return (
    <div
      style={{ aspectRatio: `${film.width}/${film.height}` }}
      className={cn(
        FILM_FRAME,
        'rounded-menu',
        isPointing &&
          'after:pointer-events-none after:absolute after:inset-0 after:rounded-menu after:shadow-film-aim',
      )}
    >
      <video
        ref={screen}
        src={address}
        muted
        playsInline
        preload="metadata"
        tabIndex={-1}
        aria-label={`${botName} using “${film.title}”`}
        onClick={player.press}
        onDoubleClick={player.enlarge}
        onPlay={player.onPlay}
        onPause={player.onRest}
        onEnded={player.onRest}
        onError={() => void player.onFault(address)}
        className={cn('block size-full', isPointing ? 'cursor-crosshair' : 'cursor-pointer')}
      />
      {isPointing && <Pins look={look} />}
      <PlayButton isAway={look.isPlaying || isPointing} onPlay={player.playOrRestart} />
    </div>
  );
}

const Pins = ({ look: { notes, seconds } }: { look: FilmViewState }) =>
  notes.map(
    (note, place) =>
      isInSight(note.at, seconds) && (
        <span
          key={note.id}
          style={{ left: `${note.x * 100}%`, top: `${note.y * 100}%` }}
          className="pointer-events-none absolute -mt-13 -ms-13 size-26 rounded-half bg-pink text-center font-system text-small leading-26 font-bold text-white shadow-film-pin motion-safe:animate-film-pin"
        >
          {place + 1}
        </span>
      ),
  );

function PlayButton({ isAway, onPlay }: { isAway: boolean; onPlay: () => void }) {
  return (
    <button
      type="button"
      aria-label="Play the film"
      onClick={onPlay}
      className={cn(
        'film-play-motion absolute top-1/2 left-1/2 grid size-68 -translate-1/2 place-items-center rounded-half ps-3 text-white hover:bg-black',
        isAway ? 'pointer-events-none scale-90 opacity-0' : 'active:scale-96',
        'bg-film-play',
      )}
    >
      <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M8 5.2v13.6L19 12z" />
      </svg>
    </button>
  );
}
