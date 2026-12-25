import type { FetchMessageObject, MessageStructureObject } from 'imapflow';
import { simpleParser } from 'mailparser';
import { chosenAccounts } from './accounts.ts';
import { recentFromAppleMail } from './appleMail.ts';
import { passwordRefused, withInbox } from './imap.ts';
import { noteFailed, noteOpened } from './signedOut.ts';
import { standIn } from './standIn.ts';
import type { EmailAccount, ImapAccount, RecentEmail, RecentQuery } from './types.ts';

const HOUR_MS = 3600_000;
const MOST_HOURS_BACK = 168;
const MOST_NEW = 40;
const MOST_LATEST = 25;
const LATEST = { hours: 336, unreadOnly: false, limit: MOST_LATEST };
const KEEP_LATEST_MS = 120_000;
const SNIPPET_LENGTH = 240;
const PARTS = {
  uid: true,
  envelope: true,
  flags: true,
  internalDate: true,
  bodyStructure: true,
  source: { start: 0, maxLength: 20_000 },
};
const latestKept = new Map<string, { at: number; list: RecentEmail[] }>();

export const forgetLatest = () => latestKept.clear();

const timeOf = ({ at }: RecentEmail) => new Date(at).getTime();
export const newestFirst = (one: RecentEmail, other: RecentEmail) => timeOf(other) - timeOf(one);

const snippetOf = (text: unknown) =>
  String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SNIPPET_LENGTH);

function hasFile(part?: MessageStructureObject): boolean {
  if (!part) return false;
  if (String(part.disposition || '').toLowerCase() === 'attachment') return true;
  return (part.childNodes || []).some(hasFile);
}

async function toRecentEmail(address: string, message: FetchMessageObject): Promise<RecentEmail> {
  const parsed = await simpleParser(message.source!).catch(() => null);
  const envelope = message.envelope!;
  const from = envelope.from?.[0] || {};
  return {
    id: `${address}:${message.uid}`,
    at: message.internalDate!,
    from: from.name ? `${from.name} <${from.address}>` : from.address,
    subject: envelope.subject || '(no subject)',
    unread: !message.flags!.has('\\Seen'),
    snippet: snippetOf(parsed?.text),
    file: hasFile(message.bodyStructure),
  };
}

function recentFromImap(account: ImapAccount, { hours, unreadOnly, limit }: RecentQuery) {
  const since = new Date(Date.now() - hours * HOUR_MS);
  return withInbox(account, async client => {
    const wanted = { since, ...(unreadOnly ? { seen: false } : {}) };
    const ids = (await client.search(wanted, { uid: true })) || [];
    const emails: RecentEmail[] = [];
    for await (const message of client.fetch(ids.slice(-limit), PARTS, { uid: true })) {
      if (message.internalDate! < since) continue;
      emails.push(await toRecentEmail(account.address, message));
    }
    return emails;
  });
}

export const recentIn = (account: EmailAccount, query: RecentQuery) =>
  account.route === 'mail' ? recentFromAppleMail(account, query) : recentFromImap(account, query);

function accountsOrNone(address?: string) {
  try {
    return chosenAccounts(address);
  } catch {
    return [];
  }
}

export async function newSince({ account, since }: { account?: string; since: number }) {
  const hoursBack = Math.ceil((Date.now() - since) / HOUR_MS) + 1;
  const hours = Math.min(MOST_HOURS_BACK, Math.max(1, hoursBack));
  const newIn = async (one: EmailAccount) => {
    try {
      const emails = await recentIn(one, { hours, unreadOnly: true, limit: MOST_NEW });
      noteOpened(one.address);
      return emails.filter(email => timeOf(email) > since).map(email => ({ ...email, account: one.address }));
    } catch (error) {
      noteFailed(one.address, error);
      return [];
    }
  };
  const lists = await Promise.all(accountsOrNone(account).map(newIn));
  return lists.flat().sort((one, other) => timeOf(one) - timeOf(other));
}

export async function latest(address?: string): Promise<RecentEmail[]> {
  if (standIn) return standIn.list;
  const accounts = chosenAccounts(address);
  const key = accounts.map(account => account.address).join();
  const kept = latestKept.get(key);
  if (kept && Date.now() - kept.at < KEEP_LATEST_MS) return kept.list;
  let fault = null as unknown;
  const latestIn = (account: EmailAccount) =>
    recentIn(account, LATEST).catch((error): RecentEmail[] => {
      fault = error;
      return [];
    });
  const lists = await Promise.all(accounts.map(latestIn));
  const list = lists.flat().sort(newestFirst).slice(0, MOST_LATEST);
  if (!list.length && fault)
    throw new Error(
      passwordRefused(fault)
        ? 'The email account does not let Brok in any more. Ask Brok to connect it again.'
        : 'Brok could not read your email just now.',
    );
  latestKept.set(key, { at: Date.now(), list });
  return list;
}
