import type { Spot } from '@shared/handyCards.ts';
import { piecesFor, pointOf, type Point } from '@shared/mapMath.ts';
import {
  MAP_COVER,
  MAP_ROOM,
  centreOfDay,
  pictureOfPiece,
  type MapDay,
  type MapStop,
} from '@shared/pageMaps.ts';
import { draw, make } from './build.ts';
import { farInWords, totalInWords } from './words.ts';

const SIDE_ROOM = 40;
const LINE_WIDTH = 4.5;
const EDGE_WIDTH = 9;

interface Placed {
  element: HTMLElement;
  point: Point;
}

const pathOf = (points: Point[]) =>
  points.map(({ x, y }, place) => `${place ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');

function drawGround(day: MapDay, centre: Point, pictures: string) {
  const ground = make('div', { class: 'bm-ground', 'aria-hidden': 'true' });
  for (const { name, x, y } of piecesFor([centre], day.zoom, MAP_COVER)) {
    const piece = make('img', { src: pictures + pictureOfPiece(name), alt: '' });
    piece.style.left = `${x - centre.x}px`;
    piece.style.top = `${y - centre.y}px`;
    piece.onerror = () => piece.remove();
    ground.append(piece);
  }
  return ground;
}

type Way = Point[] | null;

function drawWays(ways: Way[]) {
  const edges = ways.flatMap(way => (way ? [draw('path', { class: 'bm-edge', d: pathOf(way) })] : []));
  const lines = ways.map((way, place) =>
    way ? draw('path', { class: 'bm-way', d: pathOf(way), pathLength: '1', style: `--i:${place}` }) : null,
  );
  const drawing = draw('svg', { 'aria-hidden': 'true' }, ...edges, ...lines.filter(line => line !== null));
  return { drawing, lines };
}

function drawTimes(walks: MapDay['walks'], ways: Way[]) {
  const placed: Placed[] = [];
  const times = walks.map((walk, place) => {
    const way = ways[place];
    const point = way?.[Math.floor(way.length / 2)];
    if (!walk || !point) return null;
    const element = make('span', { class: 'bm-time', style: `--i:${place}` }, `${walk.minutes} min`);
    placed.push({ element, point });
    return element;
  });
  return { times, placed };
}

const drawPin = (name: string, place: number) =>
  make(
    'button',
    { type: 'button', class: 'bm-pin', 'aria-label': name, style: `--i:${place}` },
    `${place + 1}`,
  );

const drawStop = ({ name, time, note }: MapStop, place: number, walk: MapDay['walks'][number] | undefined) =>
  make(
    'button',
    { type: 'button', class: 'bm-stop' },
    make('small', {}, time ?? `Stop ${place + 1}`),
    make('b', {}, name),
    ...(note ? [make('small', {}, note)] : []),
    make('small', {}, farInWords(place, walk)),
  );

function linkStops(stops: HTMLElement[][], ways: (Element | null)[][]) {
  function choose(chosen: number) {
    for (const buttons of stops)
      buttons.forEach((button, place) => {
        button.classList.toggle('on', place === chosen);
        button.setAttribute('aria-pressed', String(place === chosen));
      });
    for (const parts of ways)
      parts.forEach((part, place) => {
        part?.classList.toggle('on', place === chosen - 1);
        part?.classList.toggle('quiet', chosen > 0 && place !== chosen - 1);
      });
  }
  for (const buttons of stops)
    buttons.forEach((button, place) => {
      for (const event of ['pointerenter', 'focus', 'click'])
        button.addEventListener(event, () => choose(place));
    });
  choose(0);
}

function fitTo(view: HTMLElement, layers: (HTMLElement | SVGElement)[], placed: Placed[]) {
  const scale = Math.min(1, (view.clientWidth || MAP_COVER.width) / (MAP_ROOM.width + SIDE_ROOM));
  view.style.setProperty('--line', `${LINE_WIDTH / scale}`);
  view.style.setProperty('--edge', `${EDGE_WIDTH / scale}`);
  for (const layer of layers) layer.style.scale = `${scale}`;
  for (const { element, point } of placed) {
    element.style.left = `${point.x * scale}px`;
    element.style.top = `${point.y * scale}px`;
  }
}

export function drawDay(day: MapDay, pictures: string) {
  const { stops, walks, zoom } = day;
  const centre = centreOfDay(day);
  function placeOf(spot: Spot) {
    const { x, y } = pointOf(spot, zoom);
    return { x: x - centre.x, y: y - centre.y };
  }
  const ways = walks.map(walk => walk && walk.path.map(placeOf));
  const ground = drawGround(day, centre, pictures);
  const { drawing, lines } = drawWays(ways);
  const { times, placed } = drawTimes(walks, ways);
  const pins = stops.map(({ name, spot }, place) => {
    const element = drawPin(name, place);
    placed.push({ element, point: placeOf(spot) });
    return element;
  });
  const rows = stops.map((stop, place) => drawStop(stop, place, walks[place - 1]));
  linkStops([pins, rows], [lines, times]);

  const middle = make(
    'div',
    { class: 'bm-middle' },
    ground,
    drawing,
    ...placed.map(({ element }) => element),
  );
  const credit = make('small', { class: 'bm-credit' }, '© OpenStreetMap');
  const view = make('div', { class: 'bm-view' }, middle, credit);
  const element = make('div', {}, view, make('div', { class: 'bm-stops' }, ...rows));
  const total = totalInWords(walks);
  if (total) element.append(make('p', { class: 'bm-total' }, total));
  return { element, fit: () => fitTo(view, [ground, drawing], placed) };
}
