import type { Colour } from '../screen/index.ts';

const STOPS = 24;
const TOO_DARK = 9;
const TOO_BRIGHT = 90;

function middle(values: number[]) {
  const sorted = values.sort((a, b) => a - b);
  return sorted[sorted.length >> 1] ?? 0;
}

const brightness = ([red, green, blue]: Colour) => red * 0.3 + green * 0.59 + blue * 0.11;

function stopIn(part: Colour[]): Colour | null {
  const red = middle(part.map(colour => colour[0]));
  const green = middle(part.map(colour => colour[1]));
  const blue = middle(part.map(colour => colour[2]));
  return red + green + blue < TOO_DARK ? null : [red, green, blue];
}

export function blend(row: Colour[]) {
  const step = row.length / STOPS;
  const stops = Array.from({ length: STOPS }, (_none, n) =>
    stopIn(row.slice(Math.floor(n * step), Math.floor((n + 1) * step))),
  );
  const seen = stops.filter(stop => stop !== null);
  const last = seen.at(-1);
  if (!last) return null;
  const average = seen.reduce((total, colour) => total + brightness(colour), 0) / seen.length;
  if (average > TOO_BRIGHT) return null;
  return stops
    .map((stop, n) => stop ?? stops.slice(n).find(each => each !== null) ?? last)
    .map(colour => `rgb(${colour.join(',')})`);
}
