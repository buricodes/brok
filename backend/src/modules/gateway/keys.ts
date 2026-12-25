import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage } from 'node:http';
import * as Platform from '../../lib/platform.ts';
import { db, save } from '../../lib/store.ts';
import * as Routines from '../routines/index.ts';
import type { ApiKeys } from './types.ts';

export type Caller = { team: true; bot?: undefined } | { bot: string; team?: undefined };

export const KEY_FILE = process.env.BROK_KEY_FILE || path.join(Platform.DATA, 'team.key');

const sha = (key: string) => crypto.createHash('sha256').update(key).digest('hex');
const same = (a: string, b: string) =>
  a && b && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const keys = (): ApiKeys => (db.apiKeys ??= { team: '', bots: {} });

export function newTeamKey() {
  const key = 'brok_team_' + crypto.randomBytes(24).toString('base64url');
  keys().team = sha(key);
  save();
  fs.writeFileSync(KEY_FILE, key + '\n', { mode: 0o600 });
  return key;
}
export function clearTeamKey() {
  keys().team = '';
  save();
  fs.rmSync(KEY_FILE, { force: true });
}

export function newBotKey(id: string) {
  if (!db.agents[id]) throw new Error('No such Bot');
  const key = 'brok_bot_' + crypto.randomBytes(24).toString('base64url');
  keys().bots[id] = sha(key);
  save();
  return key;
}
export function clearBotKey(id: string) {
  delete keys().bots[id];
  save();
}

export const keyState = () => ({
  team: !!keys().team,
  bots: Object.keys(keys().bots).filter(id => db.agents[id]),
  port: Routines.HOOK_PORT,
});

export const givenKey = (req: IncomingMessage, url: URL) =>
  String(req.headers.authorization || '').replace(/^Bearer\s+/i, '') || url.searchParams.get('key') || '';

export function callerOf(req: IncomingMessage, url: URL): Caller | null {
  const given = givenKey(req, url);
  if (!given) return null;
  const digest = sha(given);
  if (same(digest, keys().team)) return { team: true };
  const bot = Object.entries(keys().bots).find(([, saved]) => same(digest, saved));
  return bot ? { bot: bot[0] } : null;
}
