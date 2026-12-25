import { accounts } from './repository.ts';

export const cleanAddress = (address: unknown) =>
  String(address || '')
    .trim()
    .toLowerCase();

export function chosenAccounts(address?: string) {
  const all = accounts();
  if (!all.length)
    throw new Error('No email accounts are connected. Offer to connect one with connect_email.');
  if (!address) return all;
  const chosen = all.filter(account => account.address === cleanAddress(address));
  if (!chosen.length) {
    const connected = all.map(account => account.address).join(', ');
    throw new Error(`${address} is not connected. Connected: ${connected}`);
  }
  return chosen;
}

export function sendingAccount(address: string) {
  const account = accounts().find(known => known.address === cleanAddress(address));
  if (!account) throw new Error(`${address} is not connected any more. Connect it again, then send.`);
  return account;
}

export function list() {
  if (!accounts().length) return 'No email accounts are connected. Offer to connect one with connect_email.';
  return accounts()
    .map(({ address, provider, route }) => {
      const way = route === 'mail' ? 'through Apple Mail' : 'direct';
      return `- ${address} (${provider}, ${way})`;
    })
    .join('\n');
}
