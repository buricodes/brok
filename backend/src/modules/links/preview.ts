import { mayVisit } from './mayVisit.ts';
import { pullLink, readPullRequest, type PullLink } from './pullRequest.ts';
import { keyOf, makeFolder, readPreview, writePreview } from './repository.ts';
import { readPage } from './webPage.ts';
import type { KeptPreview, Preview } from './types.ts';

const KEEP_PAGE_MS = 7 * 864e5;
const KEEP_NOTHING_MS = 3600_000;
const KEEP_PULL_MS = 45_000;
const MOST_IN_MEMORY = 300;
const inMemory = new Map<string, KeptPreview>();
const underWay = new Map<string, Promise<Preview | null>>();

function isFresh({ at, v }: KeptPreview, isPull: boolean) {
  const keepPage = v ? KEEP_PAGE_MS : KEEP_NOTHING_MS;
  return Date.now() - at < (isPull ? KEEP_PULL_MS : keepPage);
}

function remember(key: string, kept: KeptPreview) {
  inMemory.set(key, kept);
  if (inMemory.size > MOST_IN_MEMORY) inMemory.delete(inMemory.keys().next().value!);
}

async function fetchPreview(link: string, key: string, pull: PullLink | null, before?: KeptPreview) {
  makeFolder();
  const found = await (pull ? readPullRequest(pull) : readPage(link)).catch(() => null);
  const kept: KeptPreview = { at: Date.now(), v: found || (pull && before?.v) || null };
  remember(key, kept);
  if (!pull) writePreview(key, kept);
  return kept.v;
}

export async function previewOf(link: string): Promise<Preview | null> {
  const pull = pullLink(link);
  if (!pull && !mayVisit(link)) return null;
  const key = keyOf(link);
  const before = inMemory.get(key) || (pull ? undefined : readPreview(key));
  if (before && isFresh(before, !!pull)) return before.v;
  const running = underWay.get(key);
  if (running) return running;
  const job = fetchPreview(link, key, pull, before).finally(() => underWay.delete(key));
  underWay.set(key, job);
  return job;
}
