import { z } from 'zod';

export interface FilmPart {
  title: string;
}
export interface TimedPart extends FilmPart {
  from: number;
}

export interface FilmInMaking {
  status: 'filming' | 'stopped';
  title: string;
  parts: FilmPart[];
  at: number;
  turn: number;
  why: string;
}
export interface ReadyFilm {
  status: 'ready';
  title: string;
  parts: TimedPart[];
  seconds: number;
  width: number;
  height: number;
  file: string;
  open: { url?: string; path?: string };
}
export type Film = FilmInMaking | ReadyFilm;

export const filmOpenedSchema = z.object({ asleep: z.boolean().optional() });
export const filmSavedSchema = z.object({ said: z.string() });
