import type { CallOptions } from '../types.ts';
import { hostAddress } from './address.ts';
import { FileGone, SignedOut } from './errors.ts';
import { accessTo } from './tokens.ts';

const ANSWER_WITHIN_MS = 30_000;
const TRIES_WITHOUT_ANSWER = 2;
const WAIT_WITHOUT_ANSWER_MS = 800;
const TRIES_WHEN_BUSY = 3;
const WAIT_WHEN_BUSY_MS = 700;

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const isBusy = (status: number) => status === 429 || status >= 500;

const send = async (address: string, key: string, { method = 'GET', body }: CallOptions) =>
  fetch(address, {
    method,
    headers: { authorization: `Bearer ${key}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(ANSWER_WITHIN_MS),
  });

async function refusalOf(response: Response) {
  const answer = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
  const said = answer?.error?.message || '';
  if (response.status === 401) return new SignedOut();
  if (response.status === 403 && /has not been used|is disabled/.test(said))
    return new Error(
      'One of the Google services is not switched on yet (Drive, Sheets, Docs or Slides). Switch it on where you made the client ID.',
    );
  if (response.status === 404 || response.status === 403) return new FileGone();
  return new Error(said ? `Google said: ${said.slice(0, 300)}` : 'Google could not do that.');
}

export async function call<Answer>(
  email: string,
  host: string,
  path: string,
  options: CallOptions = {},
): Promise<Answer> {
  const { method = 'GET', again = method === 'GET' } = options;
  let key = await accessTo(email);
  for (let tries = 0; ; tries++) {
    const response = await send(hostAddress(host) + path, key, options).catch(() => null);
    if (!response && again && tries < TRIES_WITHOUT_ANSWER) await wait(WAIT_WITHOUT_ANSWER_MS);
    else if (!response) throw new Error('Google could not be reached.');
    else if (response.status === 401 && tries < 1) key = await accessTo(email, key);
    else if (isBusy(response.status) && again && tries < TRIES_WHEN_BUSY)
      await wait(WAIT_WHEN_BUSY_MS * 2 ** tries);
    else if (!response.ok) throw await refusalOf(response);
    else return (response.status === 204 ? {} : response.json()) as Answer | Promise<Answer>;
  }
}
