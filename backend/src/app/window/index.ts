import fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { inPublic } from '../../lib/backendFolder.ts';
import * as Computers from '../../modules/computers/index.ts';
import * as Film from '../../modules/film/index.ts';
import * as Handy from '../../modules/handy/index.ts';
import * as Links from '../../modules/links/index.ts';
import * as Pages from '../../modules/pages/index.ts';
import { pictureFile } from '../../modules/watches/index.ts';
import { actionFor } from './actions/index.ts';
import { sendEvents } from './events.ts';
import { sendFile, sendHtml, sendIcon, sendMeeting, sendPreview } from './files.ts';
import { sendAnswer, sendNotFound, sendPageFile, sendPhoto } from './reply.ts';
import { rowsOf, windowState } from './state.ts';

const HOME = '/brok/app';
const PAGE_IMAGE = 'page-image/';
const SCRIPT_OR_STYLE = /^\/brok\/((?:web\/)?[a-z]+\.(js|css))$/;
const FRAMED = ['page-frame', 'html-frame'];
const WINDOW_PAGE = 'web/index.html';

type Reader = (req: IncomingMessage, res: ServerResponse, url: URL) => unknown;

export const isPageFile = (address: string) => SCRIPT_OR_STYLE.test(address);

function sendWindow(req: IncomingMessage, res: ServerResponse) {
  const framed = FRAMED.map(name => `http://${req.headers.host}${HOME}/${name}`).join(' ');
  res.setHeader(
    'content-security-policy',
    `img-src 'self' data: blob:; media-src 'self' data: blob:; frame-ancestors 'none'; frame-src http://127.0.0.1:*/vnc.html ${framed}`,
  );
  sendPageFile(res, WINDOW_PAGE, 'text/html; charset=utf-8');
}
function sendScriptOrStyle(res: ServerResponse, address: string) {
  const [, file, kind] = SCRIPT_OR_STYLE.exec(address) ?? [];
  if (!file || !fs.existsSync(inPublic(file))) return false;
  sendPageFile(res, file, `text/${kind === 'css' ? 'css' : 'javascript'}; charset=utf-8`);
  return true;
}
async function sendScreen(res: ServerResponse, botId: string | null) {
  const picture = await Computers.picture(botId || '');
  if (!picture) return sendNotFound(res);
  res.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'no-store' });
  res.end(picture);
}

const READERS: Record<string, Reader> = {
  state: (_, res) => sendAnswer(res, windowState()),
  events: sendEvents,
  rows: (_, res, url) => sendAnswer(res, rowsOf(url.searchParams)),
  file: (req, res, url) => sendFile(req, res, url.searchParams.get('path')),
  'html-frame': (req, res, url) => sendHtml(req, res, url.searchParams.get('path') ?? ''),
  look: (_, res, url) => sendPreview(res, url),
  'file-icon': (_, res, url) => sendIcon(res, url.searchParams.get('path')),
  'notch-picture': (_, res) => sendPageFile(res, 'notch.webp', 'image/webp'),
  'meeting-audio': (req, res, url) => sendMeeting(req, res, url.searchParams.get('id')),
  'watch-picture': (_, res, url) => sendPhoto(res, pictureFile(url.searchParams.get('id') || '')),
  'link-picture': (_, res, url) => Links.serve(res, url.searchParams.get('k')),
  'outside-picture': (_, res, url) => Links.serveOutside(res, url.searchParams.get('link')),
  'map-piece': (_, res, url) => Handy.serveMapPiece(res, url.searchParams),
  'film-live': (_, res, url) => Film.serveFrame(res, url.searchParams.get('agent')),
  'page-frame': (req, res, url) => Pages.serve(req, res, url),
  'page-look': (_, res, url) => Pages.look(res, url.searchParams.get('id') || ''),
  'box-picture': (_, res, url) => sendScreen(res, url.searchParams.get('agent')),
};

async function act(res: ServerResponse, name: string, input: unknown, isPost: boolean) {
  const action = actionFor(name);
  if (!action) return sendNotFound(res);
  if (!isPost) return sendAnswer(res, { error: 'POST json only' }, 405);
  sendAnswer(res, (await action(input as never)) ?? { ok: true });
}

export async function route(
  req: IncomingMessage,
  res: ServerResponse,
  address: string,
  input: unknown,
  isPost: boolean,
) {
  try {
    if (address === HOME) return sendWindow(req, res);
    if (isPageFile(address) && sendScriptOrStyle(res, address)) return;
    const name = address.slice(HOME.length + 1);
    if (name.startsWith(PAGE_IMAGE)) return await Pages.image(res, name.slice(PAGE_IMAGE.length));
    if (Object.hasOwn(READERS, name)) return await READERS[name]!(req, res, new URL(req.url!, 'http://x'));
    await act(res, name, input, isPost);
  } catch (error) {
    sendAnswer(res, { error: (error as Error).message }, 400);
  }
}
