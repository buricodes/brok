import fs from 'node:fs';

import path from 'node:path';
import * as Platform from './platform.mjs';

const TOKEN_FILE = path.join(Platform.DATA, 'mascot.token');
const BASE = process.env.BROK_NOTCH_URL || 'http://127.0.0.1:8798';

export async function mascotGet(route, { forbidden, timeoutMs = 15000, method = 'GET', json } = {}) {
  let token = '';
  try {
    token = fs.readFileSync(TOKEN_FILE, 'utf8').trim();
  } catch {}
  const down = () => new Error('The Brok notch app is not running, so this is not available right now.');
  if (!token) throw down();
  const headers = {
    authorization: `Bearer ${token}`,
    ...(json ? { 'content-type': 'application/json' } : {}),
  };
  const r = await fetch(BASE + route, {
    method,
    headers,
    body: json ? JSON.stringify(json) : undefined,
    signal: AbortSignal.timeout(timeoutMs),
  }).catch(() => {
    throw down();
  });
  if (r.status === 403) throw new Error(forbidden || 'Permission is missing on the Mac.');
  if (!r.ok)
    throw new Error(
      (await r.json().catch(() => null))?.error || `The notch app could not do that (${r.status}).`,
    );
  return r;
}

export const mascotPost = (route, json, opts = {}) => mascotGet(route, { ...opts, method: 'POST', json });
