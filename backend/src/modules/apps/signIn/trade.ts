import type { AppAccess, TokenSet } from '../types.ts';
import { reach, SignedOut } from './net.ts';

interface TokenAnswer {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number | string;
  error?: string;
}

const TRY_AGAIN_MS = 1500;
const ENDED = ['invalid_grant', 'invalid_client', 'unauthorized_client'];

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

function buildRequest({ client, resource }: AppAccess, given: Record<string, string>) {
  const headers: Record<string, string> = {
    'content-type': 'application/x-www-form-urlencoded',
    accept: 'application/json',
  };
  const form = new URLSearchParams(given);
  if (client.secret && client.how === 'client_secret_basic') {
    const pair = `${encodeURIComponent(client.id)}:${encodeURIComponent(client.secret)}`;
    headers.authorization = 'Basic ' + Buffer.from(pair).toString('base64');
  } else {
    form.set('client_id', client.id);
    if (client.secret && client.how !== 'none') form.set('client_secret', client.secret);
  }
  if (resource) form.set('resource', resource);
  return { headers, body: form.toString() };
}

export async function trade(
  access: AppAccess,
  given: Record<string, string>,
  mayRetry = false,
): Promise<TokenSet> {
  const request = buildRequest(access, given);
  const ask = () => reach(access.token, { method: 'POST', ...request, redirect: 'error' });
  const response = await ask().catch(async error => {
    if (!mayRetry) throw error;
    await wait(TRY_AGAIN_MS);
    return ask();
  });
  const answer = (await response.json().catch(() => null)) as TokenAnswer | null;
  if (!response.ok || !answer?.access_token) {
    if (ENDED.includes(answer?.error!)) throw new SignedOut('The sign in is no longer valid.');
    throw new Error('The sign in could not be finished. Try again.');
  }
  return {
    access: answer.access_token,
    refresh: answer.refresh_token || given.refresh_token || '',
    until: answer.expires_in ? Date.now() + Number(answer.expires_in) * 1000 : 0,
    at: Date.now(),
  };
}
