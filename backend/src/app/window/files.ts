import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import * as Files from '../../lib/files.ts';
import * as Platform from '../../lib/platform.ts';
import { PICTURES } from '../../modules/folders/index.ts';
import * as Previews from '../../modules/library/index.ts';
import { iconOf } from '../../modules/chatFiles/index.ts';
import { audioFile } from '../../modules/meetings/index.ts';
import { sendPhoto } from './reply.ts';

const SHOWN_FOLDERS = [
  Files.UPLOADS,
  path.join(os.homedir(), 'Brok'),
  path.join(Platform.DATA, 'bots'),
  PICTURES,
  path.join(os.homedir(), 'Downloads'),
];
const SENT_ADDRESS = /^http:\/\/127\.0\.0\.1:\d+\/files\/(sent-[0-9a-f]{16})\//;
const HTML_FILE = /\.html?$/i;
const LARGEST_HTML = 20e6;
const SEALED =
  "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'";
const MEETING_ID = /^meet_\w+$/;

const isFile = (file: string) => !!fs.statSync(file, { throwIfNoEntry: false })?.isFile();
function realPath(file: string) {
  try {
    return fs.realpathSync(file);
  } catch {
    return '';
  }
}
function notThere(res: ServerResponse) {
  res.writeHead(404);
  res.end();
}

export function sendFile(req: IncomingMessage, res: ServerResponse, wanted: string | null) {
  const file = path.resolve(wanted || '');
  if (!SHOWN_FOLDERS.some(folder => file.startsWith(folder + path.sep)) || !isFile(file))
    return notThere(res);
  Files.stream(req, res, file, { 'cache-control': 'private, max-age=3600' });
}

export function shownFile(place: string) {
  const sent = SENT_ADDRESS.exec(place)?.[1];
  const file = realPath(sent ? (Files.servedPath(sent) ?? '') : path.resolve(place));
  const isShown = SHOWN_FOLDERS.some(folder => {
    const real = realPath(folder);
    return real && file.startsWith(real + path.sep);
  });
  return isShown && isFile(file) ? file : null;
}

export function sendHtml(req: IncomingMessage, res: ServerResponse, place: string) {
  const file = shownFile(place);
  if (!file || !HTML_FILE.test(file) || fs.statSync(file).size > LARGEST_HTML) return notThere(res);
  res.writeHead(200, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'x-dns-prefetch-control': 'off',
    'referrer-policy': 'no-referrer',
    'content-security-policy': `${SEALED}; frame-ancestors http://${req.headers.host}`,
  });
  res.end(fs.readFileSync(file));
}

export async function sendPreview(res: ServerResponse, { searchParams }: URL) {
  const file = shownFile(searchParams.get('path') ?? '');
  sendPhoto(res, file && (await Previews.of(file, searchParams.has('large'))));
}

export async function sendIcon(res: ServerResponse, place: string | null) {
  const file = shownFile(place ?? '');
  sendPhoto(res, file && (await iconOf(file)), 'image/png');
}

export function sendMeeting(req: IncomingMessage, res: ServerResponse, id: string | null) {
  const file = MEETING_ID.test(id || '') && audioFile(id!);
  if (!file) return notThere(res);
  Files.stream(req, res, file, { 'cache-control': 'no-store' });
}
