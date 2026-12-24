import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import * as Files from '../files.mjs';
import * as Looks from '../looks.mjs';
import * as WebRead from '../webread.mjs';
import { isLong, line, siteOf, webLink } from './kinds.mjs';

const MOST_FILES = 40;
const PREVIEW_MS = 1500;
const PICTURE_TYPES = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/webp': 'webp',
  'image/avif': 'avif',
};
const isPicture = file => Files.mime(file).startsWith('image/');
const isFolder = file => !!fs.statSync(file, { throwIfNoEntry: false })?.isDirectory();

function newFolder() {
  const folder = path.join(Files.UPLOADS, 'shared', crypto.randomBytes(4).toString('hex'));
  fs.mkdirSync(folder, { recursive: true });
  return folder;
}

function keepCopy(file) {
  if (isFolder(file)) return file;
  const copy = path.join(newFolder(), path.basename(file));
  fs.copyFileSync(file, copy, fs.constants.COPYFILE_FICLONE);
  return copy;
}

async function download(url) {
  const page = await WebRead.fetched(url);
  const extension = PICTURE_TYPES[page.type.split(';')[0].trim().toLowerCase()];
  if (page.status !== 200 || !extension) throw new Error('That is not a picture');
  const given = path.basename(decodeURIComponent(new URL(page.url).pathname)).replace(/\.[^.]*$/, '');
  const name = given.replace(/[^\p{L}\p{N} ._-]/gu, '').slice(0, 60) || 'picture';
  const file = path.join(newFolder(), `${name}.${extension}`);
  fs.writeFileSync(file, page.body);
  return file;
}

const source = given => ({
  app: line(given.app, 60),
  title: line(given.title),
  url: webLink(given.pageUrl),
});

function readText(given) {
  const text = String(given.text || '').trim();
  if (!text) throw new Error('There is nothing to send');
  if (!isLong(text)) return { kind: 'text', text, paths: [] };
  const file = path.join(newFolder(), 'Pasted text.txt');
  fs.writeFileSync(file, text);
  const words = Files.describe(file).words;
  return {
    kind: 'text',
    text: `${text.slice(0, 200).trim()}…`,
    paths: [file],
    note: `${words.toLocaleString('en-GB')} words, sent as a file`,
  };
}

function readLink(given) {
  const link = webLink(given.url);
  if (!link) throw new Error('That link cannot be sent');
  return { kind: 'link', link, name: line(given.name) || siteOf(link), note: siteOf(link), paths: [] };
}

async function readPicture(given) {
  const shot = given.shot && fs.existsSync(given.shot) ? given.shot : '';
  const fromWeb = webLink(given.pictureUrl);
  const file = fromWeb ? await download(fromWeb).catch(() => '') : '';
  if (!file && !shot) throw new Error('That picture could not be read');
  return {
    kind: given.kind === 'screen' ? 'screen' : 'picture',
    name: line(given.name) || 'A picture',
    paths: [file || keepCopy(shot)],
  };
}

function readFiles(given) {
  const files = (given.paths || []).filter(file => path.isAbsolute(file) && fs.existsSync(file));
  if (!files.length) throw new Error('That file could not be read');
  if (files.length > MOST_FILES) throw new Error(`That is ${files.length} files. Send the folder instead.`);
  const pictures = files.every(isPicture);
  const only = files.length === 1;
  return {
    kind: pictures ? (only ? 'picture' : 'pictures') : 'files',
    name: only ? path.basename(files[0]) : `${files.length} ${pictures ? 'pictures' : 'files'}`,
    note: path.basename(path.dirname(files[0])),
    paths: files.map(keepCopy),
  };
}

const READERS = {
  text: readText,
  link: readLink,
  picture: readPicture,
  screen: readPicture,
  files: readFiles,
};

export async function read(given) {
  const reader = Object.hasOwn(READERS, given.kind) && READERS[given.kind];
  if (!reader) throw new Error('That cannot be sent to a Bot');
  return { from: source(given), ...(await reader(given)) };
}

const soon = work => Promise.race([work, new Promise(resolve => setTimeout(resolve, PREVIEW_MS, ''))]);

export async function previews(paths, base) {
  const shown = paths.filter(file => !isFolder(file)).slice(0, 3);
  const pictures = await Promise.all(
    shown.map(file => (isPicture(file) ? file : soon(Looks.of(file).catch(() => '')))),
  );
  return pictures.filter(Boolean).map(file => Files.readUrl(file, base).url);
}
