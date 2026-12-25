import * as Config from '../../../config/config.ts';

const API = process.env.BROK_DEEPGRAM_API || 'https://api.deepgram.com';
const REACH_MS = 6000;
const ERROR_LENGTH = 200;

export const HOST = 'api.deepgram.com';
export const key = () => Config.get().deepgramKey;
export const enabled = () => !!key();
export const authorization = (apiKey?: string) => ({ authorization: 'Token ' + (apiKey ?? key()) });
export const failure = (status: number | undefined, text: string) =>
  new Error(`Deepgram ${status}: ${text.slice(0, ERROR_LENGTH)}`);

const isRefused = (status: number) => status === 401 || status === 403;

interface ApiRequest {
  method?: string;
  headers?: Record<string, string>;
  body?: string | Buffer<ArrayBuffer>;
  signal?: AbortSignal;
}

export async function call(address: string, request: ApiRequest = {}, apiKey?: string) {
  const response = await fetch(API + address, {
    ...request,
    headers: { ...authorization(apiKey), ...(request.headers || {}) },
  });
  if (isRefused(response.status))
    throw new Error('Deepgram did not accept this key. Check it in Settings, Accounts and keys.');
  if (!response.ok) throw failure(response.status, await response.text().catch(() => ''));
  return response;
}

export async function reach() {
  if (!enabled()) return 'none';
  try {
    const response = await fetch(API + '/v1/projects', {
      headers: authorization(),
      signal: AbortSignal.timeout(REACH_MS),
    });
    if (response.ok) return 'ok';
    return isRefused(response.status) ? 'refused' : 'down';
  } catch {
    return 'offline';
  }
}
