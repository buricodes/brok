import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { LOOKS } from './decks/looks.ts';
import { deckHeaders, drawDeck, drawPage, pageHeaders } from './frame.ts';
import { PICTURE_TYPES } from './pictureTypes.ts';
import { findPage, lookFile, pictureFile, readContent } from './repository.ts';
import type { StoredPage } from './types.ts';

const WIDE_SLIDE = 1920;

function notFound(response: ServerResponse) {
  response.writeHead(404);
  response.end();
}

function contentOrNull(page: StoredPage, version: number) {
  try {
    return readContent(page, version);
  } catch {
    return null;
  }
}

function serveDeck(
  response: ServerResponse,
  page: StoredPage,
  content: string,
  host: string,
  asked: URLSearchParams,
) {
  const look = LOOKS.find(each => each === asked.get('look')) || page.deck!;
  const isWide = Number(asked.get('w')) === WIDE_SLIDE;
  response.writeHead(200, deckHeaders(page, host));
  response.end(drawDeck(page, content, { host, look, isGrid: asked.has('grid'), isWide }));
}

export function serve(request: IncomingMessage, response: ServerResponse, url: URL) {
  const asked = url.searchParams;
  const page = findPage(asked.get('id')!);
  const version = Number(asked.get('v')) || page?.v || 0;
  const content = page ? contentOrNull(page, version) : null;
  if (!page || content === null) {
    response.writeHead(404, { 'content-type': 'text/plain' });
    return response.end('That page is not there any more.');
  }
  const host = `http://${request.headers.host}`;
  if (page.deck) return serveDeck(response, page, content, host, asked);
  const html = drawPage(page, content, { host, isPrint: asked.has('print'), version });
  response.writeHead(200, pageHeaders(page, host));
  response.end(html);
}

export function look(response: ServerResponse, id: string) {
  const file = lookFile(id);
  if (!findPage(id) || !fs.existsSync(file)) return notFound(response);
  response.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=86400' });
  fs.createReadStream(file).pipe(response);
}

export function image(response: ServerResponse, address: string) {
  const [id = '', name = ''] = address.split('/');
  if (!findPage(id)?.images?.includes(name)) return notFound(response);
  response.writeHead(200, {
    'content-type': PICTURE_TYPES[path.extname(name)],
    'cache-control': 'private, max-age=3600',
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'",
  });
  fs.createReadStream(pictureFile(id, name))
    .on('error', () => response.destroy())
    .pipe(response);
}
