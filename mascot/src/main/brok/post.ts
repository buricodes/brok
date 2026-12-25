import { askBrok } from './key.ts';

export const BROK_PORT = 8799;
export const BROK = `http://127.0.0.1:${BROK_PORT}`;

export const postToBrok = (route: string, body: unknown, timeoutMs?: number) =>
  askBrok(BROK + route, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    ...(timeoutMs ? { signal: AbortSignal.timeout(timeoutMs) } : {}),
  });
