import { piecesFor, zoomFor } from '../../../../shared/mapMath.ts';
import {
  MAP_COVER,
  MAP_ROOM,
  centreOfDay,
  pictureOfPiece,
  spotsOf,
  type MapDay,
  type MapStop,
  type PageMaps,
} from '../../../../shared/pageMaps.ts';
import { clockIn, findSpot, findWalk, mapPiece, short } from '../handy/index.ts';
import { putPicture } from './repository.ts';
import { parseIfText } from './words.ts';
import type { StoredPage } from './types.ts';

const MOST_MAPS = 3;
const MOST_DAYS = 5;
const MOST_STOPS = 8;
const LONGEST = { name: 60, address: 160, note: 120 };
const AT_ONCE = 4;
const MAP_NAME = /^[a-zA-Z][\w-]{0,39}$/;
const UNSAFE_NAMES = ['__proto__', 'constructor', 'prototype'];

interface GivenStop {
  name?: unknown;
  address?: unknown;
  time?: unknown;
  note?: unknown;
}
interface GivenDay {
  name?: unknown;
  stops?: unknown;
}

const listOf = <Item>(given: unknown) => (Array.isArray(given) ? (given as Item[]) : []);

async function readStop({ name: givenName, address: givenAddress, ...more }: GivenStop): Promise<MapStop> {
  const address = short(givenAddress, LONGEST.address);
  const name = short(givenName, LONGEST.name) || address;
  if (!address)
    throw new Error(`The stop “${name || 'without a name'}” needs its full address with the city.`);
  const spot = await findSpot(address, `${name}, ${address}`);
  if (!spot)
    throw new Error(`“${address}” was not found on the map. Check the address or leave that stop out.`);
  const time = clockIn(more.time);
  const note = short(more.note, LONGEST.note);
  return { name, spot, ...(time && { time }), ...(note && { note }) };
}

async function readDay({ name, stops: given }: GivenDay, place: number): Promise<MapDay> {
  const stops: MapStop[] = [];
  for (const stop of listOf<GivenStop>(given)) stops.push(await readStop(stop));
  const walks: MapDay['walks'] = [];
  for (const [index, stop] of stops.slice(1).entries())
    walks.push((await findWalk(stops[index]!.spot, stop.spot)) ?? null);
  return {
    name: short(name, LONGEST.name) || `Day ${place + 1}`,
    stops,
    walks,
    zoom: zoomFor(spotsOf({ stops, walks }), MAP_ROOM),
  };
}

function checkDays(name: string, days: GivenDay[]) {
  if (!MAP_NAME.test(name) || UNSAFE_NAMES.includes(name))
    throw new Error('Each map needs a short name of letters and numbers.');
  if (!days.length || days.length > MOST_DAYS) throw new Error(`A map has 1 to ${MOST_DAYS} days.`);
  const isRightSize = days.every(({ stops }) => {
    const count = listOf(stops).length;
    return count > 0 && count <= MOST_STOPS;
  });
  if (!isRightSize) throw new Error(`Each day of a map has 1 to ${MOST_STOPS} stops.`);
}

const piecesOf = (day: MapDay) => piecesFor([centreOfDay(day)], day.zoom, MAP_COVER);

async function readPieces(days: MapDay[]) {
  const wanted = [...new Set(days.flatMap(piecesOf).map(({ name }) => name))];
  const pieces = new Map<string, Buffer>();
  const readOne = async (name: string) => {
    const picture = await mapPiece(name);
    if (picture) pieces.set(pictureOfPiece(name), picture);
  };
  for (let start = 0; start < wanted.length; start += AT_ONCE)
    await Promise.all(wanted.slice(start, start + AT_ONCE).map(readOne));
  return pieces;
}

export interface FoundMaps {
  maps: PageMaps;
  pieces: Map<string, Buffer>;
}

export function checkPlaces(maps: PageMaps, html: string) {
  for (const name of Object.keys(maps))
    if (!html.includes(`data-map="${name}"`))
      throw new Error(`Put <div data-map="${name}"></div> in the page where the map should be.`);
}

export async function findMaps(given: unknown, html: string): Promise<FoundMaps> {
  const asked = Object.entries((parseIfText(given ?? {}) ?? {}) as object).map(
    ([name, days]) => [name, listOf<GivenDay>(days)] as const,
  );
  if (asked.length > MOST_MAPS) throw new Error(`A page can have up to ${MOST_MAPS} maps.`);
  for (const [name, days] of asked) checkDays(name, days);
  const maps: PageMaps = Object.fromEntries(asked.map(([name]) => [name, []]));
  checkPlaces(maps, html);
  for (const [name, days] of asked)
    for (const [place, day] of days.entries()) maps[name]!.push(await readDay(day, place));
  return { maps, pieces: await readPieces(Object.values(maps).flat()) };
}

export function keepPieces(page: StoredPage, pieces: Map<string, Buffer>) {
  for (const [name, picture] of pieces) putPicture(page.id, name, picture);
  if (pieces.size) page.images = [...new Set([...(page.images || []), ...pieces.keys()])];
}
