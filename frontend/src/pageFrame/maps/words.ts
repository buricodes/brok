import type { Walk } from '@shared/handyCards.ts';
import { isTooFar } from '@shared/mapMath.ts';
import type { MapDay } from '@shared/pageMaps.ts';

const KILOMETRE = 1000;

const minutesInWords = (minutes: number) => `${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
const lengthInWords = (metres: number) =>
  metres < KILOMETRE ? `${metres} m` : `${(metres / KILOMETRE).toFixed(1)} km`;

export function farInWords({ stops, walks }: MapDay, place: number) {
  const [from, to, walk] = [stops[place - 1], stops[place], walks[place - 1]];
  if (!from || !to) return 'Start here';
  if (walk) return `${minutesInWords(walk.minutes)}, ${lengthInWords(walk.metres)}`;
  return isTooFar(from.spot, to.spot) ? 'Too far to walk' : '';
}

export function totalInWords(walks: (Walk | null)[]) {
  const known = walks.filter(walk => walk !== null);
  if (!known.length) return '';
  const metres = known.reduce((sum, walk) => sum + walk.metres, 0);
  const minutes = known.reduce((sum, walk) => sum + walk.minutes, 0);
  return `On foot along the streets: ${lengthInWords(metres)}, ${minutesInWords(minutes)}.`;
}
