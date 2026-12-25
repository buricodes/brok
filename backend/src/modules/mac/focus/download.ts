import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fetched } from '../../webRead/index.ts';
import { LIBRARY } from './library.ts';
import { run } from './run.ts';

export interface Download {
  url?: unknown;
  to?: unknown;
}

const DOWNLOADS = path.join(os.homedir(), 'Downloads');
const VIDEO_MS = 15 * 60_000;
const FILE_MS = 10 * 60_000;
const LARGEST_FILE = 2e9;
const LONGEST_NAME = 100;
const VIDEO_SITES =
  /(^|\.)(x\.com|twitter\.com|youtube\.com|youtu\.be|instagram\.com|tiktok\.com|vimeo\.com|reddit\.com|facebook\.com|fb\.watch|threads\.net|twitch\.tv|soundcloud\.com|linkedin\.com)$/i;

function readAddress(url: unknown) {
  try {
    return new URL(String(url));
  } catch {
    throw new Error('That is not a web address.');
  }
}

function freePath(folder: string, name: string) {
  const ending = path.extname(name);
  const stem = path.basename(name, ending).slice(0, LONGEST_NAME) || 'download';
  let file = path.join(folder, stem + ending);
  for (let copy = 2; fs.existsSync(file); copy++) file = path.join(folder, `${stem} (${copy})${ending}`);
  return file;
}

async function downloadVideo(address: URL, folder: string) {
  const given = [
    ['--no-playlist', '--no-progress'],
    ['-f', 'bv*+ba/b'],
    ['--merge-output-format', 'mp4'],
    ['-o', path.join(folder, '%(title).80s [%(id)s].%(ext)s')],
    ['--print', 'after_move:filepath'],
  ].flat();
  const { ok, out, err } = await run('yt-dlp', [...given, address.href], { timeout: VIDEO_MS });
  const file = out.trim().split('\n').filter(Boolean).pop();
  if (ok && file && fs.existsSync(file)) return `Downloaded to ${file}`;
  if (!/youtu/.test(address.hostname) && /no video|unsupported url|no media/i.test(err))
    return 'There is no video at that address. If they want the page itself, use save_to_library instead.';
  throw new Error(`The download failed: ${err.trim().split('\n').pop()!.slice(0, 300)}`);
}

function nameOf(disposition: string, address: URL) {
  const given = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i)?.[1];
  return decodeURIComponent(given || path.basename(address.pathname) || 'download');
}

async function downloadFile(address: URL, folder: string) {
  const limits = { mostBytes: LARGEST_FILE, waitMs: FILE_MS };
  const { status, type, disposition, body } = await fetched(address.href, limits);
  if (status < 200 || status > 299) throw new Error(`The site answered ${status}.`);
  if (/text\/html/i.test(type))
    return 'That address is a web page, not a file. To keep the page, use save_to_library with its text and address.';
  const file = freePath(folder, path.basename(nameOf(disposition, address)));
  fs.writeFileSync(file, body);
  return `Downloaded to ${file}`;
}

export async function download({ url, to = 'downloads' }: Download) {
  const address = readAddress(url);
  const folder = to === 'library' ? path.join(LIBRARY, 'downloads') : DOWNLOADS;
  fs.mkdirSync(folder, { recursive: true });
  return VIDEO_SITES.test(address.hostname) ? downloadVideo(address, folder) : downloadFile(address, folder);
}
