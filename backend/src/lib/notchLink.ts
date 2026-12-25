import fs from 'node:fs';
import path from 'node:path';
import * as Platform from './platform.ts';

const TOKEN_FILE = path.join(Platform.DATA, 'mascot.token');
const ADDRESS = process.env.BROK_NOTCH_URL || 'http://127.0.0.1:8798';
const USUAL_TIMEOUT_MS = 15_000;

interface Ask {
  forbidden?: string;
  timeoutMs?: number;
  method?: string;
  json?: unknown;
}

const notRunning = () => new Error('The Brok notch app is not running, so this is not available right now.');

function readToken() {
  try {
    return fs.readFileSync(TOKEN_FILE, 'utf8').trim();
  } catch {
    return '';
  }
}

async function reasonIn(response: Response) {
  const answer = (await response.json().catch(() => null)) as { error?: string } | null;
  return answer?.error || `The notch app could not do that (${response.status}).`;
}

export async function mascotGet(
  route: string,
  { forbidden, timeoutMs = USUAL_TIMEOUT_MS, method = 'GET', json }: Ask = {},
) {
  const token = readToken();
  if (!token) throw notRunning();
  const response = await fetch(ADDRESS + route, {
    method,
    headers: {
      authorization: `Bearer ${token}`,
      ...(json ? { 'content-type': 'application/json' } : {}),
    },
    body: json ? JSON.stringify(json) : undefined,
    signal: AbortSignal.timeout(timeoutMs),
  }).catch(() => {
    throw notRunning();
  });
  if (response.status === 403) throw new Error(forbidden || 'Permission is missing on the Mac.');
  if (!response.ok) throw new Error(await reasonIn(response));
  return response;
}

export const mascotPost = (route: string, json: unknown, ask: Ask = {}) =>
  mascotGet(route, { ...ask, method: 'POST', json });
