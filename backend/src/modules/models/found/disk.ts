import fs from 'node:fs';
import path from 'node:path';
import { modelsIn, nameOf } from './describe.ts';
import { modelFolders, namesIn } from './places.ts';
import type { OnDisk } from './types.ts';

const DEEPEST = 6;
const MOST_FOLDERS = 4000;
const LOOK_AGAIN_AFTER = 5000;
const SKIPPED = /^(\.|node_modules$|blobs$|refs$)/;

function foldersIn(folder: string) {
  return fs
    .readdirSync(folder, { withFileTypes: true })
    .filter(entry => !SKIPPED.test(entry.name))
    .map(entry => ({ entry, place: path.join(folder, entry.name) }))
    .filter(({ entry, place }) => entry.isDirectory() || (entry.isSymbolicLink() && isFolder(place)))
    .map(({ place }) => place);
}
const isFolder = (place: string) => !!fs.statSync(place, { throwIfNoEntry: false })?.isDirectory();

function lookIn(folder: string) {
  try {
    return { models: modelsIn(folder, namesIn(folder)), folders: foldersIn(folder) };
  } catch (error) {
    console.log('could not read the models in a folder:', (error as Error).message);
    return { models: [], folders: [] };
  }
}

function tellApart(models: OnDisk[]) {
  const named = new Map<string, OnDisk>();
  for (const model of models) {
    const twin = models.some(
      ({ id, folder }) => id === model.id && nameOf(folder).name !== nameOf(model.folder).name,
    );
    const id = twin ? `${nameOf(model.folder).name}-${model.id}`.toLowerCase() : model.id;
    if (!named.has(id)) named.set(id, { ...model, id });
  }
  return [...named.values()];
}

function search() {
  const models: OnDisk[] = [];
  const seen = new Set<string>();
  const waiting = modelFolders()
    .filter(isFolder)
    .map(folder => ({ folder, depth: 0 }));
  for (let next = waiting.shift(); next && seen.size < MOST_FOLDERS; next = waiting.shift()) {
    const { folder, depth } = next;
    const real = fs.realpathSync.native(folder);
    if (seen.has(real)) continue;
    seen.add(real);
    const found = lookIn(folder);
    models.push(...found.models);
    if (depth < DEEPEST) waiting.push(...found.folders.map(each => ({ folder: each, depth: depth + 1 })));
  }
  return tellApart(models);
}

let last: { at: number; models: OnDisk[] } = { at: 0, models: [] };

export function onDisk(isFresh = false) {
  if (isFresh || Date.now() - last.at > LOOK_AGAIN_AFTER) last = { at: Date.now(), models: search() };
  return last.models;
}
