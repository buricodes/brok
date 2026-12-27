import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import { db, rid, save } from '../../lib/store.ts';
import type { KeptFolder } from './types.ts';

export const COPIES = path.join(Platform.DATA, 'folder-copies');
export const PICTURES = path.join(Platform.DATA, 'folder-pictures');

export const allFolders = () => Object.values(db.folders ?? {});
export const folderAt = (place: string) => allFolders().find(folder => folder.path === place);
export const nameOfBot = (agentId: string) => db.agents[agentId]?.name || 'The Bot';
export const saveFolders = save;

export function folderOf(id: string) {
  const folder = db.folders?.[id];
  if (!folder) throw new Error('Brok does not keep that folder any more.');
  return folder;
}
export function addFolder(place: string): KeptFolder {
  const folder: KeptFolder = {
    id: rid('fold_'),
    path: place,
    name: path.basename(place),
    now: '',
    looks: [],
    freeFor: [],
  };
  (db.folders ??= {})[folder.id] = folder;
  save();
  return folder;
}
export function dropFolder(id: string) {
  delete db.folders?.[id];
  save();
}
