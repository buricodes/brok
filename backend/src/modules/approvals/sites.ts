import net from 'node:net';
import { db, now, save } from '../../lib/store.ts';
import { mayVisit } from '../links/mayVisit.ts';

const HOUR = 3_600_000;
const KNOWN_AFTER = 12 * HOUR;
const MOST_KNOWN = 3000;
const MOST_SEEN = 5000;
const LONGEST_HOST = 40;
const LONGEST_NAME = 20;
const LONGEST_PATH = 80;
const LINKS = /https?:\/\/[^\s"'<>\\)\]}]+/g;
const LINKS_ON_PAGE = /^\s*- \/url: "?([^"\n]+)"?$/gm;
const LOCAL = /^(localhost|host\.docker\.internal|0\.0\.0\.0|\[?::1\]?)$|\.local$/;
const PRIVATE_NETWORK = /^(127|10|192\.168|172\.(1[6-9]|2\d|3[01]))\./;

const seen = new Map<string, Set<string>>();
const agreed = new Map<string, Set<string>>();

export function urlOf(given: unknown, base?: string) {
  const link = String(given ?? '').trim();
  return URL.parse(link, base) ?? (base ? null : URL.parse(`https://${link}`));
}
export const hostOf = (given: unknown) =>
  (urlOf(given)?.hostname ?? '')
    .toLowerCase()
    .replace(/^www\./, '')
    .replace(/\.$/, '');

export function isLocal(given: unknown) {
  const url = urlOf(given);
  if (!url) return false;
  if (!/^https?:$/.test(url.protocol)) return /^(file|about):$/.test(url.protocol);
  const host = url.hostname.replace(/\.$/, '');
  return LOCAL.test(host) || (net.isIPv4(host) && PRIVATE_NETWORK.test(host));
}

function savedSites() {
  db.knownSites ??= sitesInChats();
  return db.knownSites;
}
function sitesInChats() {
  const sites: Record<string, number> = {};
  for (const { body } of Object.values(db.transcripts).flat()) {
    const host = hostOf((body as { detail?: { url?: string } }).detail?.url || 'none:');
    if (host.includes('.')) sites[host] ??= body.timestampMs || now();
  }
  return sites;
}

export function noteSite(given: unknown) {
  const host = hostOf(given);
  const sites = savedSites();
  if (!host || isLocal(given) || sites[host] || Object.keys(sites).length >= MOST_KNOWN) return;
  sites[host] = now();
  save();
}

const setOf = (sets: Map<string, Set<string>>, agentId: string) => {
  if (!sets.has(agentId)) sets.set(agentId, new Set());
  return sets.get(agentId)!;
};
const plain = (url: URL) => url.href.replace(/[.,;:!?/]+$/, '');

function noteLinks(agentId: string, links: Iterable<string>, base?: string) {
  const mine = setOf(seen, agentId);
  for (const link of links) {
    const url = urlOf(link, base);
    if (!url) continue;
    if (mine.size >= MOST_SEEN) mine.delete(mine.values().next().value!);
    mine.add(plain(url));
  }
}
export const noteLinksIn = (agentId: string, text: string) => noteLinks(agentId, text.match(LINKS) ?? []);
export const noteLinksOnPage = (agentId: string, page: string, address: string) =>
  noteLinks(
    agentId,
    [...page.matchAll(LINKS_ON_PAGE)].map(([, link]) => link!),
    address,
  );

const isPlain = (url: URL) =>
  url.pathname.length <= LONGEST_PATH &&
  mayVisit(url.href) &&
  !url.search &&
  !url.hash &&
  !url.username &&
  url.hostname.length <= LONGEST_HOST &&
  url.hostname.split('.').every(name => name.length <= LONGEST_NAME);

export const agreeTo = (agentId: string, what: string) => setOf(agreed, agentId).add(what);
export const hasAgreed = (agentId: string, what: string) => !!agreed.get(agentId)?.has(what);
export const forgetAgreed = (agentId: string) => agreed.delete(agentId);

export function isKnownSite(agentId: string, given: unknown, task: string) {
  const host = hostOf(given);
  const since = savedSites()[host];
  if (isLocal(given) || hasAgreed(agentId, host)) return true;
  if (since && now() - since > KNOWN_AFTER) return true;
  return (task.match(LINKS) ?? []).some(link => hostOf(link) === host);
}

export function mayOpen(agentId: string, given: unknown, task: string) {
  const url = urlOf(given);
  if (!url) return true;
  return isKnownSite(agentId, given, task) || isPlain(url) || !!seen.get(agentId)?.has(plain(url));
}
