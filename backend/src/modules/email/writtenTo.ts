import type { ImapFlow, MailboxObject } from 'imapflow';
import { sentFolder, withFolder, withImap } from './imap.ts';
import { accounts } from './repository.ts';
import { standIn } from './standIn.ts';
import type { EmailAccount } from './types.ts';

const KEEP_MS = 6 * 3600_000;
const TRY_AGAIN_MS = 12 * 60_000;
const NEWEST_SENT = 800;

let kept: { at: number; addresses: Set<string> | null } = { at: 0, addresses: null };
export const forgetWrittenTo = () => {
  kept.at = 0;
};

async function peopleInOpenFolder(client: ImapFlow) {
  const people: string[] = [];
  const count = (client.mailbox as MailboxObject).exists;
  if (!count) return people;
  const newest = `${Math.max(1, count - NEWEST_SENT + 1)}:*`;
  for await (const { envelope } of client.fetch(newest, { envelope: true }))
    for (const { address } of [...(envelope!.to || []), ...(envelope!.cc || [])])
      if (address) people.push(address.toLowerCase());
  return people;
}

async function writtenFrom(account: EmailAccount): Promise<string[] | null> {
  if (account.route === 'mail') return null;
  return withImap(account, async client => {
    const folder = await sentFolder(client);
    if (!folder) return null;
    return withFolder(client, folder.path, () => peopleInOpenFolder(client), { readOnly: true });
  }).catch(() => null);
}

export async function writtenTo(): Promise<Set<string> | null> {
  if (standIn) return new Set(standIn.known);
  if (Date.now() - kept.at < KEEP_MS) return kept.addresses;
  const lists = await Promise.all(accounts().map(writtenFrom));
  const complete = lists.filter(list => list !== null);
  const isSure = lists.length > 0 && complete.length === lists.length;
  kept = isSure
    ? { at: Date.now(), addresses: new Set(complete.flat()) }
    : { at: Date.now() - KEEP_MS + TRY_AGAIN_MS, addresses: null };
  return kept.addresses;
}
