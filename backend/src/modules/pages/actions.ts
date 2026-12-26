import { checkPage } from './checkPage.ts';
import { isLook } from './decks/looks.ts';
import { readTitle } from './editing.ts';
import { exportPage } from './exportPage.ts';
import { readingForWindow, readingsOf } from './readings.ts';
import * as Pages from './repository.ts';
import { list, summaryOf, tellWindow } from './summary.ts';
import { writeVersion } from './versions.ts';
import type { PageRequest, StoredPage } from './types.ts';

const LARGEST_STATE = 400_000;
const LONGEST_KEY = 120;
const LONGEST_ERROR = 600;
const KEPT_ERRORS = 8;
const UNSAFE_KEYS = ['__proto__', 'constructor', 'prototype'];
const LINK_KINDS = ['http:', 'https:', 'mailto:'];

function saveAndTell() {
  Pages.savePages();
  tellWindow();
}

async function readData({ id, force }: PageRequest & { force?: unknown }) {
  const readings = await readingsOf(id, { force: !!force });
  const { sources } = Pages.needPage(id);
  return { data: Object.fromEntries(sources.map(({ name }) => [name, readingForWindow(readings[name])])) };
}

function keepValue({ id, key, value }: PageRequest & { key?: unknown; value?: unknown }) {
  const page = Pages.needPage(id);
  const state = Pages.readState(page);
  const name = String(key || '').slice(0, LONGEST_KEY);
  if (UNSAFE_KEYS.includes(name)) throw new Error('Unknown key');
  state[name] = value;
  const text = JSON.stringify(state);
  if (text.length > LARGEST_STATE) throw new Error('This page has no room to keep more.');
  Pages.putState(page, text);
  return { ok: true };
}

function noteError({ id, text }: PageRequest & { text?: unknown }) {
  const page = Pages.needPage(id);
  const others = (page.errors || []).filter(error => error.text !== text);
  const newest = { v: page.v, text: String(text || '').slice(0, LONGEST_ERROR) };
  page.errors = [...others, newest].slice(-KEPT_ERRORS);
  Pages.savePages();
  return { ok: true };
}

function holdsLink(page: StoredPage, link: string) {
  const everything = (Pages.readContent(page) + JSON.stringify(Pages.readReadings(page)))
    .replaceAll('&amp;', '&')
    .replaceAll('\\/', '/');
  return everything.includes(link) || everything.includes(link.replace(/\/$/, ''));
}

function checkLink({ id, url }: PageRequest & { url: string }) {
  const page = Pages.needPage(id);
  const address = new URL(String(url));
  if (!LINK_KINDS.includes(address.protocol)) throw new Error('That link cannot be opened.');
  return { known: holdsLink(page, url), host: address.host || address.href };
}

function rename({ id, title: given }: PageRequest & { title?: unknown }) {
  const page = Pages.needPage(id);
  const title = readTitle(given);
  if (title) page.title = title;
  saveAndTell();
  return summaryOf(page);
}

function changeLight({ id, isLight }: PageRequest & { isLight?: unknown }) {
  Pages.needPage(id).isLight = isLight === true;
  saveAndTell();
  return { ok: true };
}

function readDeck({ id }: PageRequest) {
  const page = Pages.needPage(id);
  if (!page.deck) throw new Error('This is not a deck.');
  return { slides: Pages.readSlides(page), look: page.deck, v: page.v };
}

function changeLook({ id, look }: PageRequest & { look: unknown }) {
  const page = Pages.needPage(id);
  if (!page.deck || !isLook(look)) throw new Error('Unknown look');
  page.deck = look;
  saveAndTell();
  return { ok: true };
}

async function saveToDownloads({ id, as }: PageRequest & { as?: unknown }) {
  const page = Pages.needPage(id);
  if (!page.deck) await readingsOf(page.id).catch(() => {});
  return exportPage(page, String(as || 'pdf'));
}

function putBack({ id, v }: PageRequest & { v: unknown }) {
  const page = Pages.needPage(id);
  const version = Number(v);
  if (!page.versions.some(kept => kept.v === version)) throw new Error('That version is not kept any more.');
  writeVersion(
    page,
    Pages.readContent(page, version),
    `Back to version ${version}`,
    Pages.readMaps(page, version),
  );
  saveAndTell();
  checkPage(page).then(tellWindow);
  return summaryOf(page);
}

function remove({ id }: PageRequest) {
  Pages.removePage(Pages.needPage(id).id);
  tellWindow();
  return { ok: true };
}

export const OPS = {
  pages: ({ agentId }: { agentId?: string }) => ({ list: list(agentId) }),
  'page-data': readData,
  'page-save': keepValue,
  'page-error': noteError,
  'page-link': checkLink,
  'page-name': rename,
  'page-light': changeLight,
  deck: readDeck,
  'deck-look': changeLook,
  'page-export': saveToDownloads,
  'page-back': putBack,
  'page-remove': remove,
};
