import crypto from 'node:crypto';
import { now } from '../../lib/store.ts';
import * as Apps from '../apps/index.ts';
import * as WebRead from '../webRead/index.ts';
import { readOwnSubject } from './ownSubjects.ts';
import { findPage, needPage, putReadings, readReadings } from './repository.ts';
import { shorten } from './words.ts';
import type { Reading, Readings, Source, StoredPage } from './types.ts';

const FRESH_MS = 60_000;
const LARGEST_READING = 1_000_000;

interface AppCall {
  app: string;
  tool: string;
  input: unknown;
  exact?: boolean;
}

const readingNow = new Map<string, Promise<Readings>>();

const signatureOf = (source: Source) =>
  crypto.createHash('sha1').update(JSON.stringify(source)).digest('hex').slice(0, 10);

async function readLink(link: string): Promise<unknown> {
  const { status, type, text } = await WebRead.get(link);
  if (status >= 400) throw new Error(`The link answered with ${status}.`);
  if (/json/i.test(type) || /^\s*[[{]/.test(text)) {
    try {
      return JSON.parse(text);
    } catch {}
  }
  return /html/i.test(type) ? WebRead.textOf(WebRead.at(WebRead.parse(text), '')) : text;
}

async function readApp(agentId: string, source: Source): Promise<unknown> {
  const call = source.appId ? { ...source, app: source.appId, exact: true } : source;
  const answer = await Apps.look(agentId, call as AppCall);
  source.appId ??= answer.id;
  if (answer.data) return answer.data;
  try {
    return JSON.parse(answer.text);
  } catch {
    return answer.text;
  }
}

async function readSource(page: StoredPage, source: Source): Promise<unknown> {
  if (source.brok) return readOwnSubject(source.brok, page.agentId);
  if (source.link) return readLink(source.link);
  return readApp(page.agentId, source);
}

async function takeReading(page: StoredPage, source: Source, before: Reading | undefined): Promise<Reading> {
  try {
    const value = await readSource(page, source);
    if (JSON.stringify(value ?? null).length > LARGEST_READING)
      throw new Error('It sent more than a page can hold. Ask for less.');
    return { value: value ?? null, at: now(), tried: now() };
  } catch (error) {
    const lastGood = before?.sig === signatureOf(source) ? before : undefined;
    return {
      value: lastGood?.value ?? null,
      at: lastGood?.at || 0,
      tried: now(),
      error: shorten((error as Error).message, 240),
    };
  }
}

async function readAll(page: StoredPage, before: Readings) {
  const readings: Readings = {};
  await Promise.all(
    page.sources.map(async source => {
      const reading = await takeReading(page, source, before[source.name]);
      readings[source.name] = { ...reading, sig: signatureOf(source) };
    }),
  );
  if (findPage(page.id)) putReadings(page, readings);
  return readings;
}

export function readingsOf(id: string, { force = false } = {}): Promise<Readings> {
  const page = needPage(id);
  const before = readReadings(page);
  const isFresh = (source: Source) => {
    const reading = before[source.name];
    return !!reading && now() - reading.tried < FRESH_MS;
  };
  if (!page.sources.length || (!force && page.sources.every(isFresh))) return Promise.resolve(before);

  const running = readingNow.get(id);
  if (running) return running;
  const job = readAll(page, before).finally(() => readingNow.delete(id));
  readingNow.set(id, job);
  return job;
}

export const readingForWindow = (reading: Reading | undefined) => ({
  value: reading?.value ?? null,
  at: reading?.at || 0,
  error: reading?.error,
});
