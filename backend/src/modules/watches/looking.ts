import { now } from '../../lib/store.ts';
import { Fault } from '../webRead/index.ts';
import * as Changes from './changes/index.ts';
import { read } from './reading/index.ts';
import { saveWatches, watches } from './repository.ts';
import { announce, lookingAt, watchOut } from './shown.ts';
import { tellChange, wasToldEnough, wordsFor } from './telling.ts';
import { AGAIN_MS, DAY_MS, MINUTE_MS } from './timing.ts';
import { noteTrouble } from './trouble.ts';
import type { Reading, Verdict, Watch } from './types.ts';
import { wait } from '../../lib/wait.ts';

const MOST_EVENTS = 20;
const MOST_LOOKS = 400;
const MOST_TEXT = 60_000;
const MOST_EMAILS = 300;
const MOST_KEYS = 1500;

export function watchById(id: string) {
  const watch = watches()[id];
  if (!watch) throw new Error('Nothing is watched there any more.');
  return watch;
}

const subjectOf = ({ part, cond, url }: Watch) => JSON.stringify([part, cond, url]);

async function readTwice(watch: Watch, isStale: () => boolean) {
  const first = await read(watch);
  const verdict = Changes.judge(watch, first);
  if (watch.kind !== 'page' || !verdict.moved || first.items) return { reading: first, verdict };
  await wait(AGAIN_MS);
  if (isStale()) return null;
  const reading = await read(watch);
  return { reading, verdict: Changes.judge(watch, reading) };
}

function keysAfter({ kind, seen }: Watch, items: Reading['items']) {
  if (!items) return undefined;
  const fresh = items.map(({ key }) => key);
  const known = seen.keys || [];
  if (kind === 'email') return [...known, ...fresh].slice(-MOST_EMAILS);
  return [...new Set([...fresh, ...known])].slice(0, MOST_KEYS);
}

function noteChange(watch: Watch, text: string, verdict: Verdict) {
  const words = wordsFor(watch, verdict, text);
  const event = { at: now(), line: words.line, told: verdict.tell };
  watch.events = [...watch.events, event].slice(-MOST_EVENTS);
  if (verdict.tell) tellChange(watch, words, verdict);
}

function keepReading(watch: Watch, { text, items, until }: Reading, verdict: Verdict) {
  if (verdict.blind) throw new Fault('number', 'There is no number to read there any more.');
  delete watch.fault;
  delete watch.offSince;
  watch.fails = 0;
  const mustWait = verdict.tell && wasToldEnough(watch);
  watch.looks.push([now(), verdict.moved ? 1 : 0]);
  watch.nextAt = now() + watch.every * MINUTE_MS;
  if (mustWait) return false;
  if (verdict.moved) noteChange(watch, text, verdict);
  watch.seen = {
    text: text.slice(0, MOST_TEXT),
    at: until ?? now(),
    met: verdict.met,
    keys: keysAfter(watch, items),
    count: items?.length,
  };
  return true;
}

async function lookOnce(watch: Watch, isStale: () => boolean) {
  try {
    const seen = await readTwice(watch, isStale);
    return !!seen && !isStale() && keepReading(watch, seen.reading, seen.verdict);
  } catch (error) {
    if (!isStale()) noteTrouble(watch, error as Error);
    if (!(error instanceof Fault)) console.log(`watch ${watch.id}: ${(error as Error).message}`);
    return true;
  }
}

export async function look(id: string, isAsked = false) {
  const watch = watchById(id);
  if (lookingAt.has(id)) return watchOut(watch);
  lookingAt.add(id);
  announce();
  const subject = subjectOf(watch);
  const isStale = () => watches()[id] !== watch || (!watch.on && !isAsked) || subjectOf(watch) !== subject;
  let isDone = false;
  try {
    isDone = await lookOnce(watch, isStale);
  } finally {
    watch.looks = watch.looks.filter(([at]) => at > now() - DAY_MS).slice(-MOST_LOOKS);
    lookingAt.delete(id);
    saveWatches();
    announce();
  }
  return isDone ? watchOut(watch) : undefined;
}
