import type { ReadyFilm } from '@shared/film.ts';

const ROUNDING = 0.01;
const PIN_SECONDS = 0.4;

export function clockText(seconds: number) {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

export const partAt = ({ parts }: ReadyFilm, seconds: number) =>
  Math.max(
    0,
    parts.findLastIndex(({ from }) => from <= seconds + ROUNDING),
  );

export function shareOfPart({ parts, seconds: length }: ReadyFilm, place: number, seconds: number) {
  const from = parts[place]?.from ?? 0;
  const to = parts[place + 1]?.from ?? length;
  return Math.max(0, Math.min(1, (seconds - from) / Math.max(ROUNDING, to - from)));
}

export const isInSight = (at: number, seconds: number) => Math.abs(at - seconds) < PIN_SECONDS;
