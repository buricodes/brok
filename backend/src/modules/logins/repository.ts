import fs from 'node:fs';
import path from 'node:path';
import { UPLOADS } from '../../lib/files.ts';
import { db, now, save } from '../../lib/store.ts';
import { vault } from '../../lib/vault.ts';
import type { SavedLogin } from './types.ts';

const ROOM = 2;
const PICTURES = path.join(UPLOADS, 'signins');
const passwords = vault<{ pass: string }>('signins.enc', 'Brok Sign ins');

export const saveLogins = () => save();
export const listLogins = () => (db.signins ??= []);
export const savedRows = () => Object.entries(db.transcripts || {});
export const isKnown = (botId: string) => !!db.agents[botId];
export const nameOfBot = (botId: string) => db.agents[botId]?.name || 'Brok';
export const onlyBots = (ids: string[] = []) =>
  [...new Set(ids)].filter(id => db.agents[id] && db.agents[id].kind !== ROOM);

export function removeLogin(login: SavedLogin) {
  passwords.remove(login.id);
  db.signins = listLogins().filter(other => other !== login);
  save();
}

export const readPassword = (id: string) => passwords.read(id)?.pass;
export const savePassword = (id: string, pass: string) => passwords.write(id, { pass });

export function savePicture(id: string, picture: Buffer | null) {
  if (!picture) return '';
  const file = path.join(PICTURES, `${id}-${now()}.jpg`);
  fs.mkdirSync(PICTURES, { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, picture, { mode: 0o600 });
  return file;
}
