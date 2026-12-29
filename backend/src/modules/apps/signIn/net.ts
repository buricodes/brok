import type { FetchOptions } from '../types.ts';

const ANSWER_MS = 15_000;

export const PROTOCOL = '2025-06-18';
export class SignedOut extends Error {}

const isLocal = ({ hostname }: URL) => /^(127(\.\d+){3}|localhost|\[::1\]|0\.0\.0\.0)$/.test(hostname);

export function safeUrl(given: unknown) {
  let url: URL;
  try {
    url = new URL(String(given));
  } catch {
    throw new Error('That is not a link Brok can use.');
  }
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isLocal(url)))
    throw new Error('The link has to start with https.');
  if (url.username || url.password) throw new Error('Leave the user name and password out of the link.');
  return url;
}

export function namedBy(link: URL, given: unknown) {
  const url = safeUrl(given);
  if (isLocal(url) && !isLocal(link))
    throw new Error('That link points back at this computer, so Brok stopped.');
  return url;
}

export async function reach(url: string, options: FetchOptions = {}) {
  safeUrl(url);
  try {
    return await fetch(url, { ...options, signal: AbortSignal.timeout(ANSWER_MS) });
  } catch {
    throw new Error('It could not be reached. Check your internet connection and try again.');
  }
}

export async function readJson<Answer>(url: string): Promise<Answer | null> {
  try {
    const response = await reach(url, { headers: { accept: 'application/json' } });
    return response.ok ? ((await response.json()) as Answer) : null;
  } catch {
    return null;
  }
}
