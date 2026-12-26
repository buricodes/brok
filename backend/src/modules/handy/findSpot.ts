import type { Spot } from '../../../../shared/handyCards.ts';
import { readMaps } from './askMaps.ts';

const HOST = 'nominatim.openstreetmap.org';
const GAP_MS = process.env.BROK_MAPS ? 0 : 1100;
const MOST_KEPT = 500;

interface Found {
  lat: string;
  lon: string;
}

const MAPS_AWAY =
  'The map service does not answer just now, so the address could not be looked up. It is not wrong. Try again in a minute.';

const known = new Map<string, Spot | undefined>();
let last: Promise<unknown> = Promise.resolve();

function inTurn<Answer>(ask: () => Promise<Answer>) {
  const turn = last.then(ask);
  last = turn.catch(() => {}).then(() => new Promise(resolve => setTimeout(resolve, GAP_MS)));
  return turn;
}

async function search(words: string) {
  const query = new URLSearchParams({ q: words, format: 'jsonv2', limit: '1' });
  const [found] = await inTurn(() => readMaps<Found[]>(HOST, `/search?${query}`));
  const spot = found && { lat: Number(found.lat), lng: Number(found.lon) };
  return spot && Number.isFinite(spot.lat) && Number.isFinite(spot.lng) ? spot : undefined;
}

async function lookUp(words: string) {
  if (known.has(words)) return known.get(words);
  const spot = await search(words);
  if (known.size > MOST_KEPT) known.clear();
  known.set(words, spot);
  return spot;
}

export async function findSpot(...waysToSay: string[]) {
  let isAway = false;
  for (const words of waysToSay.filter(Boolean)) {
    const spot = await lookUp(words).catch(() => {
      isAway = true;
      return undefined;
    });
    if (spot) return spot;
  }
  if (isAway) throw new Error(MAPS_AWAY);
  return undefined;
}
