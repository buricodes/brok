import { useEffect, type MouseEvent, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import type { ReadyFilm } from '@shared/film.ts';
import { isMissing } from '@/lib/api.ts';
import type { ShowLarge } from '../../chat.ts';
import { focusNote, MOST_NOTES, type FilmView } from './FilmView.ts';

const NEARLY_OVER = 0.1;
const JUST_INSIDE = 0.02;

export function useFilmPlayer(
  screen: RefObject<HTMLVideoElement | null>,
  film: ReadyFilm,
  view: FilmView,
  showLarge: ShowLarge,
) {
  useEffect(() => () => view.change({ isPlaying: false }), [view]);

  const play = () => void screen.current?.play().catch(() => undefined);
  const pause = () => screen.current?.pause();

  function goTo(seconds: number) {
    view.change({ seconds });
    if (screen.current) screen.current.currentTime = seconds;
  }

  function follow() {
    const video = screen.current;
    if (!video) return;
    view.change({ seconds: video.currentTime });
    if (!video.paused) requestAnimationFrame(follow);
  }

  function addNote(video: HTMLVideoElement, { clientX, clientY }: MouseEvent) {
    const { notes } = view.state;
    if (notes.length >= MOST_NOTES) return;
    const box = video.getBoundingClientRect();
    const seconds = video.currentTime;
    const note = {
      id: crypto.randomUUID(),
      x: (clientX - box.x) / box.width,
      y: (clientY - box.y) / box.height,
      at: seconds,
      text: '',
    };
    flushSync(() => view.change({ seconds, notes: [...notes, note] }));
    focusNote(note);
  }

  return {
    goTo,
    pause,
    playOrRestart() {
      if (view.state.seconds >= film.seconds - NEARLY_OVER) goTo(0);
      play();
    },
    openPart(from: number) {
      goTo(from + JUST_INSIDE);
      if (view.state.mode !== 'point') play();
    },
    press(event: MouseEvent<HTMLVideoElement>) {
      const video = event.currentTarget;
      if (!video.paused) video.pause();
      else if (view.state.mode === 'point') addNote(video, event);
      else play();
    },
    enlarge({ currentTarget: video }: MouseEvent<HTMLVideoElement>) {
      if (view.state.mode === 'point') return;
      video.pause();
      showLarge(video.src, 'video', film.title);
    },
    onPlay() {
      view.change({ isPlaying: true });
      follow();
    },
    onRest: () => view.change({ isPlaying: false }),
    async onFault(address: string) {
      if (await isMissing(address)) view.change({ isGone: true });
    },
  };
}
export type FilmPlayer = ReturnType<typeof useFilmPlayer>;
