import { refreshCalendar } from './calendar.ts';
import { prepareEvening } from './evening.ts';
import { appendRows, deleteRowsBefore, memory, save } from './repository.ts';
import { forgetSegments } from './segments.ts';
import { isPaused } from './settings.ts';
import { PRIVATE, siteOf } from './sites.ts';
import { DAY_MS, dayOf, MINUTE_MS } from './time.ts';
import type {
  Sample,
  SeenRow,
  SeenScreen,
  SeenWindow,
  StoredRow,
  StoredScreen,
  StoredWindow,
} from './types.ts';
import { watchLive } from './watchLive.ts';

const MOST_SAMPLES = 2000;
const OLDEST_SAMPLE_MS = 3 * DAY_MS;
const MOST_SCREENS = 4;
const MOST_WINDOWS = 3;
const LONGEST_TITLE = 200;
const DAYS_KEPT = 90;
const TIDY_EVERY_MS = 10 * MINUTE_MS;

let lastTidied = 0;

const shortTitle = (title: string | undefined) => String(title || '').slice(0, LONGEST_TITLE);

function isPrivate(app: string, title: string | undefined) {
  const { never } = memory();
  return never.includes(app) || never.includes(siteOf(app, title)) || PRIVATE.test(title || '');
}

function frontOf(front: Sample['front']): SeenRow['f'] {
  if (!front?.app) return null;
  if (isPrivate(front.app, front.title)) return ['Private', ''];
  return [front.app, front.secret ? '' : shortTitle(front.title)];
}

function storedWindow({ app, title, share, front }: SeenWindow): StoredWindow {
  const isHidden = isPrivate(app, title);
  return [isHidden ? 'Private' : app, isHidden ? '' : shortTitle(title), Number(share) || 0, front ? 1 : 0];
}

const storedScreen = ({ name, display, windows }: SeenScreen): StoredScreen => [
  name || `Display ${(display! | 0) + 1}`,
  (windows || []).slice(0, MOST_WINDOWS).map(storedWindow),
];

function rememberDisplays(screens: SeenScreen[], seen: number) {
  const { displays } = memory();
  for (const { name, builtIn, main, w, h } of screens)
    if (name) displays[name] = { name, builtIn: !!builtIn, main: !!main, w, h, seen };
}

const storedRow = (sample: Sample, t: number): SeenRow => ({
  t,
  i: Math.round(Number(sample.idle) || 0),
  l: sample.locked ? 1 : 0,
  f: frontOf(sample.front),
  s: (sample.screens || []).slice(0, MOST_SCREENS).map(storedScreen),
});

function takeIn(sample: Sample, time: number): StoredRow {
  rememberDisplays(sample.screens || [], time);
  const row = storedRow(sample, time);
  watchLive(row);
  return row;
}

function tidyNowAndThen() {
  if (Date.now() - lastTidied <= TIDY_EVERY_MS) return;
  lastTidied = Date.now();
  prepareEvening().catch(() => {});
  deleteRowsBefore(dayOf(Date.now() - DAYS_KEPT * DAY_MS));
}

function storeRows(rowsByDay: Record<string, StoredRow[]>) {
  let added = 0;
  for (const [day, rows] of Object.entries(rowsByDay)) {
    appendRows(day, rows);
    forgetSegments(day);
    added += rows.length;
  }
  if (added) save();
  return added;
}

export function addSamples(samples: unknown) {
  if (!Array.isArray(samples)) return 0;
  const paused = isPaused();
  const rowsByDay: Record<string, StoredRow[]> = {};
  for (const sample of samples.slice(0, MOST_SAMPLES) as Sample[]) {
    const time = Number(sample.t);
    if (!time || Math.abs(Date.now() - time) > OLDEST_SAMPLE_MS) continue;
    const row: StoredRow = paused ? { t: time, p: 1 } : takeIn(sample, time);
    (rowsByDay[dayOf(time)] ||= []).push(row);
  }
  const added = storeRows(rowsByDay);
  refreshCalendar().catch(() => {});
  tidyNowAndThen();
  return added;
}
