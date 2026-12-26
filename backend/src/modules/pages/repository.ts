import fs from 'node:fs';
import path from 'node:path';
import type { PageMaps } from '../../../../shared/pageMaps.ts';
import * as Platform from '../../lib/platform.ts';
import { db, save } from '../../lib/store.ts';
import type { Readings, Slide, StoredPage } from './types.ts';

const FOLDER = path.join(Platform.DATA, 'pages');
const READINGS = 'data.json';
const STATE = 'state.json';
const LOOK = 'look.jpg';

const storedPages = () => (db.pages ??= {});
const folderOf = (id: string) => path.join(FOLDER, id);
const contentFile = (page: Pick<StoredPage, 'id' | 'deck'>, version: number) =>
  path.join(folderOf(page.id), `v${version}.${page.deck ? 'json' : 'html'}`);

export const everyPage = (): StoredPage[] => Object.values(storedPages());
export const countPages = () => Object.keys(storedPages()).length;
export const findPage = (id: string): StoredPage | undefined => storedPages()[id];
export const savePages = () => save();

export function needPage(id: string): StoredPage {
  const page = findPage(id);
  if (!page) throw new Error('That page is not there any more.');
  return page;
}

export function addPage(page: StoredPage) {
  storedPages()[page.id] = page;
  save();
}

export function removePage(id: string) {
  delete storedPages()[id];
  save();
  fs.rmSync(folderOf(id), { recursive: true, force: true });
}

function putFile(id: string, name: string, content: string) {
  const file = path.join(folderOf(id), name);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(`${file}.tmp`, content, { mode: 0o600 });
  fs.renameSync(`${file}.tmp`, file);
}

function readJson<Kept>(id: string, name: string, fallback: Kept): Kept {
  try {
    return JSON.parse(fs.readFileSync(path.join(folderOf(id), name), 'utf8'));
  } catch {
    return fallback;
  }
}

export const readContent = (page: StoredPage, version = page.v) =>
  fs.readFileSync(contentFile(page, version), 'utf8');
export const putContent = (page: StoredPage, content: string) =>
  putFile(page.id, path.basename(contentFile(page, page.v)), content);
export function removeContent(page: StoredPage, version: number) {
  for (const file of [contentFile(page, version), path.join(folderOf(page.id), `maps${version}.json`)])
    fs.rmSync(file, { force: true });
}

export const readSlides = (page: StoredPage): Slide[] => JSON.parse(readContent(page));
export function firstSlideOf(page: StoredPage) {
  try {
    return readSlides(page)[0];
  } catch {
    return null;
  }
}

export const readReadings = (page: StoredPage) => readJson<Readings>(page.id, READINGS, {});
export const putReadings = (page: StoredPage, readings: Readings) =>
  putFile(page.id, READINGS, JSON.stringify(readings));

export const readState = (page: StoredPage) => readJson<Record<string, unknown>>(page.id, STATE, {});
export const putState = (page: StoredPage, state: string) => putFile(page.id, STATE, state);

const mapsFile = (version: number) => `maps${version}.json`;
export const readMaps = (page: StoredPage, version = page.v) =>
  readJson<PageMaps>(page.id, mapsFile(version), {});
export const putMaps = (page: StoredPage, maps: PageMaps) =>
  putFile(page.id, mapsFile(page.v), JSON.stringify(maps));

export const lookFile = (id: string) => path.join(folderOf(id), LOOK);
export function putLook(id: string, picture: Buffer) {
  const file = lookFile(id);
  fs.writeFileSync(file, picture);
  return file;
}

export const pictureFolder = (id: string) => path.join(folderOf(id), 'images');
export const pictureFile = (id: string, name: string) => path.join(pictureFolder(id), name);
export function putPicture(id: string, name: string, picture: Buffer) {
  fs.mkdirSync(pictureFolder(id), { recursive: true });
  fs.writeFileSync(pictureFile(id, name), picture);
}
export function keepPicture(id: string, name: string, from: string) {
  fs.mkdirSync(pictureFolder(id), { recursive: true });
  fs.copyFileSync(from, pictureFile(id, name));
}
