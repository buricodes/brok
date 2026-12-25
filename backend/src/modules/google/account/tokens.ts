import { signIns } from '../repository.ts';
import type { GoogleTokens } from '../types.ts';
import { hostAddress } from './address.ts';
import { SignedOut } from './errors.ts';

const TOKEN_WITHIN_MS = 20_000;
const REVOKE_WITHIN_MS = 10_000;
const RENEW_BEFORE_END_MS = 60_000;
const USUAL_SECONDS = 3600;
const TOKEN_HOST = 'oauth2.googleapis.com';

interface TokenAnswer {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number | string;
  scope?: string;
  error?: string;
}

const renewals = new Map<string, Promise<string>>();

async function askForTokens(form: Record<string, string>) {
  try {
    return await fetch(`${hostAddress(TOKEN_HOST)}/token`, {
      method: 'POST',
      body: new URLSearchParams(form),
      signal: AbortSignal.timeout(TOKEN_WITHIN_MS),
      redirect: 'error',
    });
  } catch {
    throw new Error('Google could not be reached. Check your internet connection and try again.');
  }
}

export async function tokensFor(form: Record<string, string>): Promise<GoogleTokens> {
  const response = await askForTokens(form);
  const answer = (await response.json().catch(() => ({}))) as TokenAnswer;
  if (response.ok && answer.access_token)
    return {
      access: answer.access_token,
      refresh: answer.refresh_token || form.refresh_token || '',
      until: Date.now() + (Number(answer.expires_in) || USUAL_SECONDS) * 1000,
      scope: answer.scope || '',
    };
  if (answer.error === 'invalid_grant') throw new SignedOut();
  if (answer.error === 'invalid_client')
    throw new Error('Google does not know that client ID or secret. Check them and try again.');
  throw new Error('Google did not finish the sign in. Try again.');
}

async function renew(email: string) {
  const { refresh, client } = signIns.read(email)!;
  const tokens = await tokensFor({
    grant_type: 'refresh_token',
    refresh_token: refresh,
    client_id: client.id,
    client_secret: client.secret,
  });
  signIns.write(email, { ...signIns.read(email)!, ...tokens });
  return tokens.access;
}

function renewOnce(email: string) {
  const running = renewals.get(email);
  if (running) return running;
  const renewal = renew(email).finally(() => renewals.delete(email));
  renewals.set(email, renewal);
  return renewal;
}

export async function accessTo(email: string, refused = ''): Promise<string> {
  const saved = signIns.read(email);
  if (!saved) throw new SignedOut();
  if (saved.access !== refused && saved.until - RENEW_BEFORE_END_MS > Date.now()) return saved.access;
  if (!saved.refresh) throw new SignedOut();
  return renewOnce(email);
}

export function isSignedIn(email: string) {
  try {
    return !!signIns.read(email);
  } catch {
    return true;
  }
}

export async function forgetSignIn(email: string) {
  const saved = signIns.read(email);
  signIns.remove(email);
  if (!saved) return;
  await fetch(`${hostAddress(TOKEN_HOST)}/revoke`, {
    method: 'POST',
    body: new URLSearchParams({ token: saved.refresh || saved.access }),
    signal: AbortSignal.timeout(REVOKE_WITHIN_MS),
  }).catch(() => {});
}
