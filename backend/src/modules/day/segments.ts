import { categoryOf } from './categories.ts';
import { readRows } from './repository.ts';
import { AUDIO, cleanTitle, siteOf } from './sites.ts';
import { midnightOf, MINUTE_MS } from './time.ts';
import type { Lanes, Moment, SeenRow, Segment, Segments, StoredRow, StoredWindow } from './types.ts';

const AWAY_IDLE_SECONDS = 120;
const LONGEST_FILM_IDLE_SECONDS = 3600;
const LONGEST_SILENT_FILM_IDLE_SECONDS = 1800;
const LARGE_SIDE_WINDOW = 0.3;
const VISIBLE_WINDOW = 0.15;
const MERGE_GAP_MINUTES = 0.5;
const LONGEST_SAMPLE_MINUTES = 0.5;
const LAST_SAMPLE_MINUTES = 1 / 6;

const cache: Record<string, Segments> = {};
export const forgetSegments = (day: string) => {
  delete cache[day];
};
export const forgetAllSegments = () => Object.keys(cache).forEach(forgetSegments);

const isFront = (window: StoredWindow) => !!window[3];

function frontOf(row: SeenRow) {
  if (!row.f) return null;
  const [app, title] = row.f;
  const screen = (row.s || []).find(([, windows]) =>
    windows.some(window => window[0] === app && isFront(window)),
  );
  return { app: siteOf(app, title), title: cleanTitle(title), display: screen?.[0] || null };
}

const sideWindowsOf = (row: SeenRow) =>
  (row.s || []).flatMap(([display, windows]) =>
    windows
      .filter(window => !isFront(window) && (window[2] >= LARGE_SIDE_WINDOW || AUDIO.test(window[1])))
      .map(([app, title]) => ({
        app: siteOf(app, title),
        title: cleanTitle(title),
        display,
        hasSound: AUDIO.test(title),
      })),
  );

export function momentOf(row: StoredRow): Moment {
  if (row.p) return { app: null, cat: 'other', paused: true };
  const front = frontOf(row);
  if (front && !row.l && !(row.i >= AWAY_IDLE_SECONDS)) return { ...front, cat: categoryOf(front.app) };
  if (row.l || !(row.i < LONGEST_FILM_IDLE_SECONDS)) return { app: null, cat: 'away' };
  if (front && categoryOf(front.app) === 'watch') return { ...front, cat: 'watch' };
  const film = sideWindowsOf(row).find(
    window =>
      categoryOf(window.app) === 'watch' && (window.hasSound || row.i < LONGEST_SILENT_FILM_IDLE_SECONDS),
  );
  if (!film) return { app: null, cat: 'away' };
  return { app: film.app, cat: 'watch', title: film.title, display: film.display, side: true };
}

export function lengthOfSample(rows: StoredRow[], index: number) {
  const next = rows[index + 1];
  const minutes = next ? (next.t - rows[index]!.t) / MINUTE_MS : LAST_SAMPLE_MINUTES;
  return Math.min(LONGEST_SAMPLE_MINUTES, minutes);
}

const continues = (last: Segment, segment: Segment) =>
  last.app === segment.app &&
  last.cat === segment.cat &&
  !!last.paused === !!segment.paused &&
  !!last.onscreen === !!segment.onscreen &&
  segment.start - last.end <= MERGE_GAP_MINUTES;

function addSegment<Kind extends Segment>(list: Kind[], segment: Kind) {
  const last = list[list.length - 1];
  if (!last || !continues(last, segment)) {
    list.push(segment);
    return;
  }
  last.end = segment.end;
  if (segment.title) last.title = segment.title;
}

function mainWindowOf(windows: StoredWindow[]) {
  const front = windows.find(isFront);
  if (front) return front;
  return windows
    .filter(window => window[2] >= VISIBLE_WINDOW || AUDIO.test(window[1]))
    .sort((one, other) => other[2] - one[2])[0];
}

function addToLanes(lanes: Lanes, row: StoredRow, moment: Moment, start: number, end: number) {
  for (const [display, windows] of row.s || []) {
    if (typeof display === 'number') continue;
    const window = mainWindowOf(windows);
    if (!window) continue;
    const app = siteOf(window[0], window[1]);
    addSegment((lanes[display] ||= []), {
      start,
      end,
      app,
      cat: categoryOf(app),
      title: cleanTitle(window[1]),
      display,
      onscreen: !(isFront(window) && app === moment.app),
    });
  }
}

export function segmentsOf(day: string): Segments {
  if (cache[day]) return cache[day];
  const rows = readRows(day);
  const midnight = midnightOf(day);
  const segments: Segment[] = [];
  const lanes: Lanes = {};
  for (const [index, row] of rows.entries()) {
    const length = lengthOfSample(rows, index);
    if (length <= 0) continue;
    const start = (row.t - midnight) / MINUTE_MS;
    const end = start + length;
    const moment = momentOf(row);
    addSegment(segments, {
      start,
      end,
      app: moment.app,
      cat: moment.cat,
      title: moment.title || '',
      display: moment.display || null,
      paused: moment.paused || undefined,
    });
    if (!moment.paused && moment.cat !== 'away') addToLanes(lanes, row, moment, start, end);
  }
  return (cache[day] = { segments, lanes, rows: rows.length });
}
