import type { Place, PlacesFound } from '../../../../shared/handyCards.ts';
import * as Transcript from '../../lib/transcript.ts';
import { findSpot } from './findSpot.ts';
import { findWalk } from './findWalk.ts';
import { clockIn, linkIn, phoneIn, short } from './given.ts';

const MOST_PLACES = 6;
const MOST_TIMES = 5;
const MOST_PEOPLE = 40;
const LONGEST = { name: 60, address: 160, kind: 40, about: 160 };

interface GivenPlace {
  name?: unknown;
  address?: unknown;
  kind?: unknown;
  rating?: unknown;
  about?: unknown;
  phone?: unknown;
  link?: unknown;
  picture?: unknown;
  times?: unknown;
}
export interface PlacesRequest {
  places?: GivenPlace[];
  from?: unknown;
  people?: unknown;
}

const numberIn = (given: unknown, most: number) => {
  const number = Number(given);
  return Number.isFinite(number) && number > 0 && number <= most ? number : undefined;
};

const timesIn = (given: unknown) =>
  (Array.isArray(given) ? given : []).flatMap(time => clockIn(time) ?? []).slice(0, MOST_TIMES);

function placeFrom(given: GivenPlace): Place {
  const name = short(given.name, LONGEST.name);
  const address = short(given.address, LONGEST.address);
  if (!name || !address) throw new Error('Every place needs a name and its full address with the city.');
  const details = {
    kind: short(given.kind, LONGEST.kind),
    about: short(given.about, LONGEST.about),
    rating: numberIn(given.rating, 5),
    phone: phoneIn(given.phone),
    link: linkIn(given.link),
    picture: linkIn(given.picture),
  };
  const known = Object.entries(details).filter(([, value]) => value);
  return { name, address, times: timesIn(given.times), ...Object.fromEntries(known) };
}

const cityIn = (address: string) => address.split(',').slice(-2).join(',').trim();

async function onTheMap(place: Place, from: PlacesFound['from']): Promise<Place> {
  const { name, address } = place;
  const spot = await findSpot(address, `${name}, ${address}`, `${name}, ${cityIn(address)}`).catch(
    () => undefined,
  );
  if (!spot) return place;
  const walk = from && (await findWalk(from.spot, spot));
  return { ...place, spot, ...(walk && { walk }) };
}

async function startOfWalk(given: unknown): Promise<PlacesFound['from']> {
  const name = short(given, LONGEST.address);
  const spot = name ? await findSpot(name).catch(() => undefined) : undefined;
  return spot && { name, spot };
}

export async function showPlaces(agentId: string, { places = [], from, people }: PlacesRequest) {
  if (!places.length) throw new Error('There are no places to show.');
  if (places.length > MOST_PLACES) throw new Error(`Show at most ${MOST_PLACES} places, the best ones.`);
  const wanted = places.map(placeFrom);
  const start = await startOfWalk(from);
  const list: Place[] = [];
  for (const place of wanted) list.push(await onTheMap(place, start));
  const count = numberIn(people, MOST_PEOPLE);
  const found: PlacesFound = {
    list,
    ...(start && { from: start }),
    ...(count && { people: Math.round(count) }),
  };
  Transcript.append(agentId, { kind: 'send-message', message: { type: 'places-card', places: found } });
  const lost = list.filter(({ spot }) => !spot).map(({ name }) => name);
  const missing = lost.length
    ? ` Not found on the map: ${lost.join(', ')}. Check the address, unless the map service is away.`
    : '';
  const noStart = short(from, 1) && !start ? ' The starting point was not found, so no walks are shown.' : '';
  const walks = list.flatMap(({ name, walk }) => (walk ? `${name}: ${walk.minutes} minutes on foot` : []));
  return `The places are in this chat on a map. Do not list them again, just say in one or two sentences which one you would pick and why.${walks.length ? ` ${walks.join(', ')}.` : ''}${missing}${noStart}`;
}
