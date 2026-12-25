import type { SavedSignIn } from '../types.ts';
import * as Vault from '../vault.ts';
import { cancel } from './flow.ts';
import { reach, SignedOut } from './net.ts';
import { trade } from './trade.ts';

const RENEW_BEFORE_MS = 60_000;
const renewing = new Map<string, Promise<string>>();

function needsRenewing(signIn: SavedSignIn, stale: string, isEarly: boolean) {
  if (isEarly && signIn.refresh) return true;
  if (stale) return signIn.access === stale;
  return !!signIn.until && signIn.until - RENEW_BEFORE_MS < Date.now();
}

async function renew(id: string, signIn: SavedSignIn) {
  try {
    const given = { grant_type: 'refresh_token', refresh_token: signIn.refresh };
    const tokens = await trade(signIn, given, true);
    const saved = Vault.read(id);
    if (!saved) throw new SignedOut('Signed out');
    if (saved.access === signIn.access) keepTokens(id, { ...signIn, ...tokens });
    return Vault.read(id)!.access;
  } catch (error) {
    const saved = Vault.read(id);
    if (error instanceof SignedOut && saved && saved.access !== signIn.access) return saved.access;
    throw error;
  }
}

function keepTokens(id: string, signIn: SavedSignIn) {
  try {
    Vault.write(id, signIn);
  } catch (error) {
    console.error(`app sign in kept in memory only: ${(error as Error).message}`);
  }
}

export async function token(id: string, stale = '', isEarly = false): Promise<string> {
  const signIn = Vault.read(id);
  if (!signIn) throw new SignedOut('Signed out');
  if (!needsRenewing(signIn, stale, isEarly)) return signIn.access;
  if (!signIn.refresh) {
    if (!stale && signIn.until > Date.now()) return signIn.access;
    throw new SignedOut('Signed out');
  }
  if (!renewing.has(id))
    renewing.set(
      id,
      renew(id, signIn).finally(() => renewing.delete(id)),
    );
  return renewing.get(id)!;
}

export async function forget(id: string) {
  const signIn = Vault.read(id);
  cancel(id);
  Vault.remove(id);
  if (!signIn?.revoke) return;
  const { client, refresh, access, revoke } = signIn;
  for (const secret of [refresh, access]) {
    if (!secret) continue;
    const form = new URLSearchParams({ token: secret, client_id: client.id });
    if (client.secret) form.set('client_secret', client.secret);
    await reach(revoke, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    }).catch(() => {});
  }
}
