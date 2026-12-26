import type { Spot, Walk } from './handyCards.ts';
import { centreOf, pointOf } from './mapMath.ts';

export interface MapStop {
  name: string;
  time?: string;
  note?: string;
  spot: Spot;
}
export interface MapDay {
  name: string;
  stops: MapStop[];
  walks: (Walk | null)[];
  zoom: number;
}
export type PageMaps = Record<string, MapDay[]>;

export const MAP_ROOM = { width: 760, height: 340 };
export const MAP_COVER = { width: 1000, height: 640 };
export const pictureOfPiece = (name: string) => `map-${name.replaceAll('/', '-')}.png`;

export const spotsOf = ({ stops, walks }: Pick<MapDay, 'stops' | 'walks'>) => [
  ...stops.map(({ spot }) => spot),
  ...walks.flatMap(walk => walk?.path ?? []),
];
export const centreOfDay = (day: MapDay) => centreOf(spotsOf(day).map(spot => pointOf(spot, day.zoom)));
