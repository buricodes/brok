import fs from 'node:fs';
import type { OutgoingHttpHeaders } from 'node:http';
import { inPublic } from '../../lib/backendFolder.ts';
import { printSlides } from './decks/print.ts';
import { readMaps, readReadings, readState } from './repository.ts';
import type { DeckLook, Slide, StoredPage } from './types.ts';

const STYLE = fs.readFileSync(inPublic('pageframe.css'), 'utf8');
const PRINT_STYLE =
  '<style>@page{size:A4;margin:12mm 0;background:PAPER}html{print-color-adjust:exact}tr,svg,img,figure,li,button{break-inside:avoid}h1,h2,h3{break-after:avoid}.bm *{animation:none!important}</style>';
const DARK_PAPER = '#121212';
const LIGHT_PAPER = '#faf9f7';
const WIDE_SLIDE_STYLE = '<style>.dsl{width:1920px!important;height:1080px}</style>';

const pictureAddress = (page: StoredPage, host: string, name = '') =>
  `${host}/brok/app/page-image/${page.id}/${name}`;

export const pageHeaders = (page: StoredPage, host: string): OutgoingHttpHeaders => ({
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'x-dns-prefetch-control': 'off',
  'referrer-policy': 'no-referrer',
  'content-security-policy': `sandbox allow-scripts allow-forms; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob: ${pictureAddress(page, host)}; media-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors ${host}`,
});

export const deckHeaders = (page: StoredPage, host: string): OutgoingHttpHeaders => ({
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'content-security-policy': `sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src ${pictureAddress(page, host)}; frame-ancestors ${host}`,
});

const pageScript = () => fs.readFileSync(inPublic('web/pageframe.js'), 'utf8');

const forScript = (value: unknown) =>
  JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');

function readingsFor(page: StoredPage) {
  const kept = readReadings(page);
  const readings = page.sources.map(({ name }) => {
    const reading = kept[name];
    if (!reading) return [name, { value: null, at: 0 }];
    return [name, { value: reading.value, at: reading.at, error: reading.error }];
  });
  return Object.fromEntries(readings);
}

export function drawPage(
  page: StoredPage,
  content: string,
  { host, isPrint, version }: { host: string; isPrint: boolean; version?: number },
) {
  const maps = readMaps(page, version);
  const given = forScript({
    key: page.id,
    data: readingsFor(page),
    state: readState(page),
    ...(Object.keys(maps).length && { maps, pictures: pictureAddress(page, host), isPrint }),
  });
  const print = PRINT_STYLE.replace('PAPER', page.isLight ? LIGHT_PAPER : DARK_PAPER);
  let html = content;
  for (const name of page.images || [])
    html = html.replaceAll(`images/${name}`, pictureAddress(page, host, name));
  return `<!doctype html><html lang="en"${page.isLight ? ' data-light' : ''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><style>${STYLE}</style><script>window.__brok=${given};\n${pageScript()}</script>${isPrint ? print : ''}</head><body>\n${html}`;
}

interface DeckView {
  host: string;
  look: DeckLook;
  isGrid: boolean;
  isWide: boolean;
}
export function drawDeck(page: StoredPage, content: string, { host, look, isGrid, isWide }: DeckView) {
  const slides: Slide[] = JSON.parse(content);
  const drawn = printSlides(slides, { look, isGrid, addressOf: name => pictureAddress(page, host, name) });
  const title = page.title.replace(/[<&]/g, ' ');
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${title}</title><body>${drawn}${isWide ? WIDE_SLIDE_STYLE : ''}`;
}
