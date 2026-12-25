import { now, rid } from '../../lib/store.ts';
import * as KeyStore from '../../lib/keystore.ts';
import { makeFolder } from './folders.ts';
import { keyAccounts, saveAccounts } from './repository.ts';

const KEYCHAIN = 'Brok Claude Key';
const LABEL_LENGTH = 40;
const known = new Map<string, string>();

export function readKey(id: string) {
  if (known.has(id)) return known.get(id);
  const key = KeyStore.read(KEYCHAIN, id);
  if (key) known.set(id, key);
  return key;
}
export function storeKey(id: string, key: string) {
  KeyStore.write(KEYCHAIN, id, key);
  known.delete(id);
}
export function forgetKey(id: string) {
  KeyStore.remove(KEYCHAIN, id);
  known.delete(id);
}
export const accountWithKey = (key: string) => keyAccounts().find(({ id }) => readKey(id) === key);

export function keepKey(key: string, label?: unknown) {
  const id = rid('key_');
  storeKey(id, key);
  makeFolder(id);
  const name = String(label || '')
    .trim()
    .slice(0, LABEL_LENGTH);
  keyAccounts().push({ id, label: name || null, last4: key.slice(-4), addedAt: now() });
  saveAccounts();
  return id;
}
