import { db } from '../../lib/store.ts';
import { Attention } from '../approvals/index.ts';
import * as Inbox from '../inbox/index.ts';
import { Mishaps } from '../routines/index.ts';
import { chosenAccounts } from './accounts.ts';
import { passwordRefused } from './imap.ts';

const TITLE = 'An email account signed out';
const AFTER_SAVING_MS = 500;
const refusing = new Set<string>();

const isBack = (address: string) => Mishaps.isBack({ mail: address });

export function noteOpened(address: string) {
  if (refusing.delete(address)) isBack(address);
}
export function noteConnected(address: string) {
  if (refusing.delete(address)) setTimeout(() => isBack(address), AFTER_SAVING_MS);
}
export function noteFailed(address: string, error: unknown) {
  if (!passwordRefused(error) || refusing.has(address)) return;
  refusing.add(address);
  const message = `${address} does not let Brok in any more, so no Bot can read it. Ask Brok to connect it again.`;
  const botId = db.settings.mainAgentId;
  Inbox.add({
    botId,
    section: 'heads',
    level: 'attention',
    title: TITLE,
    message,
    key: `mail-out:${address}`,
  } as unknown as Parameters<typeof Inbox.add>[0]);
  Attention.pushAlert({ botId, botName: 'Brok', title: TITLE, message, level: 'attention' });
}

export function signedOut(account?: string) {
  try {
    const addresses = chosenAccounts(account).map(({ address }) => address);
    return addresses.find(address => refusing.has(address)) || '';
  } catch {
    return '';
  }
}
