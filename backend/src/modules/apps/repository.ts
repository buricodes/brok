import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import { db, rid, save } from '../../lib/store.ts';
import type { ConnectedApp } from './types.ts';

const ROOM = 2;

export const connectedApps = (): Record<string, ConnectedApp> => (db.apps ??= {});
export const listConnected = () => Object.values(connectedApps());
export const saveApps = () => save();

export const mainBot = () => db.settings.mainAgentId;
export const findBot = (id: string) => db.agents[id];
export const onlyKnownBots = (ids: string[]) => ids.filter(id => db.agents[id]);
export const isBot = (id: string) => !!db.agents[id] && db.agents[id].kind !== ROOM;
export const botIds = () =>
  Object.values(db.agents)
    .filter(({ kind }) => kind !== ROOM)
    .map(({ id }) => id);
export const alwaysAllowed = () => db.settings.alwaysAllow || [];
export const savedRows = () => Object.entries(db.transcripts || {});

export function savePicture(botId: string, picture: Buffer, ending: string) {
  const folder = path.join(Platform.DATA, 'bots', botId, 'app-pictures');
  fs.mkdirSync(folder, { recursive: true });
  const file = path.join(folder, `${rid('pic_')}.${ending}`);
  fs.writeFileSync(file, picture);
  return file;
}
