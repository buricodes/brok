import { db, save, now } from '../../lib/store.ts';
import * as KeyStore from '../../lib/keystore.ts';
import type { EmailAccount, ImapAccount, MailServer, NewAccount } from './types.ts';

const KEYCHAIN = 'Brok Mail';

export const accounts = (): EmailAccount[] => (db.emailAccounts ??= []);

function replaceAccounts(list: EmailAccount[]) {
  db.emailAccounts = list;
  save();
}
export function addAccount(account: NewAccount) {
  const before = accounts().find(({ address }) => address === account.address);
  replaceAccounts([
    ...accounts().filter(known => known !== before),
    { ...account, connectedAt: now(), ...(before?.signature && { signature: before.signature }) },
  ]);
}
export function keepSignature(address: string, signature: string) {
  const account = accounts().find(known => known.address === address);
  if (!account || (account.signature ?? '') === signature) return;
  account.signature = signature;
  save();
}
export const removeAccount = (address: string) =>
  replaceAccounts(accounts().filter(account => account.address !== address));

export function rememberOutgoingServer(account: ImapAccount, server: MailServer) {
  account.smtp = server;
  save();
}

export const writePassword = (address: string, password: string) =>
  KeyStore.write(KEYCHAIN, address, password);
export const readPassword = (address: string) => KeyStore.read(KEYCHAIN, address);
export const removePassword = (address: string) => KeyStore.remove(KEYCHAIN, address);
