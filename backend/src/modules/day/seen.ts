import { setImmediate as breathe } from 'node:timers/promises';
import { categoryOf } from './categories.ts';
import { isPrivate } from './hidden.ts';
import { DATE, memory, readRows, recordedDays } from './repository.ts';
import { lengthOfSample, momentOf } from './segments.ts';
import { dayOf, durationText } from './time.ts';
import type { StoredRow } from './types.ts';

const MOST_FOUND = 15;
const HIDDEN = 'Private';
const UNREAD_COUNT = /^\(\d+\+?\)\s*/;
const ACCENTS = /\p{M}/gu;
const NOT_A_WORD = /[^\p{L}\p{N}]+/gu;
const PLAIN_WORD = /^[a-z0-9]+$/;

export interface SeenQuestion {
  words?: unknown;
  site?: unknown;
  from?: unknown;
  to?: unknown;
}
interface Seen {
  title: string;
  site: string;
  first: number;
  last: number;
  minutes: number;
}
interface Wanted {
  words: string[];
  site: string;
}

const plain = (text: unknown) =>
  String(text ?? '')
    .normalize('NFD')
    .replace(ACCENTS, '')
    .toLowerCase()
    .replace(NOT_A_WORD, ' ')
    .trim();

const hasWord = (text: string, word: string) =>
  PLAIN_WORD.test(word) ? ` ${text}`.includes(` ${word}`) : text.includes(word);

const mayTell = (site: string) => !!memory().videoTitles || categoryOf(site) !== 'watch';

function seenIn(row: StoredRow) {
  const { app, title } = momentOf(row);
  if (!app || !title || app === HIDDEN) return null;
  if (isPrivate(app, title) || (row.f && isPrivate(row.f[0], row.f[1]))) return null;
  return { site: app, title: title.replace(UNREAD_COUNT, '') };
}

function addDay(seen: Map<string, Seen>, rows: StoredRow[]) {
  for (const [index, row] of rows.entries()) {
    const found = seenIn(row);
    if (!found) continue;
    const key = `${found.site}\u0000${plain(found.title)}`;
    const minutes = lengthOfSample(rows, index);
    const known = seen.get(key);
    if (!known) {
      seen.set(key, { ...found, first: row.t, last: row.t, minutes });
      continue;
    }
    known.first = Math.min(known.first, row.t);
    known.last = Math.max(known.last, row.t);
    known.minutes += minutes;
  }
}

function matching({ words, site }: Wanted) {
  return (seen: Seen) => {
    const place = plain(seen.site);
    if (site && !hasWord(place, site)) return { seen, score: 0 };
    const text = `${plain(seen.title)} ${place}`;
    return { seen, score: words.length ? words.filter(word => hasWord(text, word)).length : 1 };
  };
}

const whenText = (time: number) =>
  new Date(time).toLocaleString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

const told = ({ title, site, first, last, minutes }: Seen) => ({
  title,
  site,
  lastSeen: whenText(last),
  firstSeen: dayOf(first) === dayOf(last) ? undefined : whenText(first),
  inFront: minutes < 1 ? 'under a minute' : durationText(minutes),
});

function dayFrom(value: unknown) {
  const day = String(value ?? '').trim();
  if (day && !DATE.test(day)) throw new Error('Write days as YYYY-MM-DD.');
  return day;
}

export async function findSeen(asked: SeenQuestion = {}) {
  const from = dayFrom(asked.from);
  const to = dayFrom(asked.to);
  const wanted = {
    words: [...new Set(plain(asked.words).split(' ').filter(Boolean))],
    site: plain(asked.site),
  };
  if (!wanted.words.length && !wanted.site && !from)
    throw new Error('Give some words, a site or a day to look for.');
  const days = recordedDays().filter(day => (!from || day >= from) && (!to || day <= to));
  const seen = new Map<string, Seen>();
  for (const day of days) {
    addDay(seen, readRows(day));
    await breathe();
  }
  const matches = [...seen.values()]
    .map(matching(wanted))
    .filter(({ score }) => score > 0)
    .sort((one, other) => other.score - one.score || other.seen.last - one.seen.last)
    .map(match => match.seen);
  const open = matches.filter(({ site }) => mayTell(site));
  return {
    found: open.slice(0, MOST_FOUND).map(told),
    more: Math.max(0, open.length - MOST_FOUND) || undefined,
    videosLeftOut:
      open.length < matches.length
        ? 'Some matches are videos or music. Their names stay out until the user turns on “Remember what you watched” in Your day.'
        : undefined,
    searchedFrom: days[0],
    searchedTo: days.at(-1),
  };
}
