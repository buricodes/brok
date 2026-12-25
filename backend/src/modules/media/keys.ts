import * as KeyStore from '../../lib/keystore.ts';
import { PROVIDERS } from './providers.ts';

const SERVICE = 'Brok Media Key';
const REFUSED = [401, 403];
const known = new Map<string, string>();

export function keyOf(provider: string) {
  if (!known.has(provider)) known.set(provider, KeyStore.read(SERVICE, provider));
  return known.get(provider)!;
}
export function storeKey(provider: string, value: string) {
  if (value) KeyStore.write(SERVICE, provider, value);
  else KeyStore.remove(SERVICE, provider);
  known.set(provider, value);
}

const TRIALS: Record<string, (key: string) => Promise<Response>> = {
  openai: key => fetch('https://api.openai.com/v1/models', { headers: { authorization: `Bearer ${key}` } }),
  google: key =>
    fetch('https://generativelanguage.googleapis.com/v1beta/models', { headers: { 'x-goog-api-key': key } }),
  replicate: key =>
    fetch('https://api.replicate.com/v1/account', { headers: { authorization: `Bearer ${key}` } }),
};
export async function check(provider: string, key: string) {
  const response = await TRIALS[provider]?.(key).catch(() => null);
  if (response && REFUSED.includes(response.status))
    throw new Error(`${PROVIDERS[provider]!.name} did not accept that key.`);
}
