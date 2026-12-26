import type { Spot, Walk } from '../../../../shared/handyCards.ts';
import { readMaps } from './askMaps.ts';

const HOST = 'routing.openstreetmap.de';
const MOST_METRES = 6000;
const METRES_PER_DEGREE = 111_320;
const MOST_POINTS = 160;

interface Routes {
  routes?: { distance: number; duration: number; geometry: { coordinates: [number, number][] } }[];
}

function straightLine(from: Spot, to: Spot) {
  const squeeze = Math.cos((from.lat * Math.PI) / 180);
  return Math.hypot(to.lat - from.lat, (to.lng - from.lng) * squeeze) * METRES_PER_DEGREE;
}

function thinned(points: [number, number][]) {
  const step = Math.max(1, Math.ceil(points.length / MOST_POINTS));
  return points
    .filter((_, place) => place % step === 0 || place === points.length - 1)
    .map(([lng, lat]) => ({ lat, lng }));
}

export async function findWalk(from: Spot, to: Spot): Promise<Walk | undefined> {
  if (straightLine(from, to) > MOST_METRES) return undefined;
  const ends = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  const address = `/routed-foot/route/v1/foot/${ends}?overview=full&geometries=geojson`;
  const answer = await readMaps<Routes>(HOST, address).catch(() => undefined);
  const route = answer?.routes?.[0];
  if (!route) return undefined;
  return {
    minutes: Math.max(1, Math.round(route.duration / 60)),
    metres: Math.round(route.distance / 10) * 10,
    path: thinned(route.geometry.coordinates),
  };
}
