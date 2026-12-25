import { accountWithKey, keepKey } from './accountKeys.ts';

const LOOKS_LIKE_A_KEY = /^sk-ant-[A-Za-z0-9_-]{20,}$/;
const WAIT_MS = 15_000;
const REFUSED = [401, 403];

const askAnthropic = (key: string) =>
  fetch('https://api.anthropic.com/v1/models?limit=1', {
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    signal: AbortSignal.timeout(WAIT_MS),
  }).catch(() => null);

export async function addKey(given: unknown, label?: unknown) {
  const key = String(given || '').trim();
  if (!LOOKS_LIKE_A_KEY.test(key))
    throw new Error('That does not look like an Anthropic API key. It starts with sk-ant-.');
  if (accountWithKey(key)) throw new Error('That key is already saved.');
  const response = await askAnthropic(key);
  if (!response) throw new Error('Could not reach Anthropic to check the key. Try again.');
  if (REFUSED.includes(response.status)) throw new Error('Anthropic did not accept that key.');
  return keepKey(key, label);
}
