import type { FetchMessageObject, ImapFlow, MessageStructureObject, SearchObject } from 'imapflow';
import { simpleParser } from 'mailparser';
import { chosenAccounts } from './accounts.ts';
import { recentFromAppleMail } from './appleMail.ts';
import { passwordRefused, withInbox, withSpam } from './imap.ts';
import { noteFailed, noteOpened } from './signedOut.ts';
import { standIn } from './standIn.ts';
import type { EmailAccount, ImapAccount, RecentEmail, RecentQuery } from './types.ts';

const HOUR_MS = 3600_000;
const MOST_HOURS_BACK = 168;
const MOST_NEW = 40;
const MOST_LATEST = 25;
const MOST_LOOKED_AT = 1000;
export const SPAM_MARK = 'spam-';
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
  const disposition = String(part.disposition || '').toLowerCase();
  if (disposition === 'attachment') return true;
  const name = part.dispositionParameters?.filename || part.parameters?.name;
  const isDecoration = String(part.type).startsWith('image/') && !!part.id;
  if (disposition === 'inline' && name && !isDecoration) return true;
  return (part.childNodes || []).some(hasFile);
}

async function toRecentEmail(idStart: string, message: FetchMessageObject): Promise<RecentEmail> {
  const parsed = await simpleParser(message.source!).catch(() => null);
  const envelope = message.envelope!;
  const from = envelope.from?.[0] || {};
  return {
    id: `${idStart}${message.uid}`,
    at: message.internalDate!,
    from: from.name ? `${from.name} <${from.address}>` : from.address,
    subject: envelope.subject || '(no subject)',
    unread: !message.flags!.has('\\Seen'),
    snippet: snippetOf(parsed?.text),
    file: hasFile(message.bodyStructure),
    messageId: envelope.messageId,
  };
}

function searchFor({ hours, unreadOnly, before, find = [], from }: RecentQuery): SearchObject {
  const texts = find.map(text => ({ text }));
  return {
    since: new Date(Date.now() - hours * HOUR_MS),
    ...(before && { before }),
    ...(unreadOnly && { seen: false }),
    ...(from && { from }),
    ...(texts.length > 1 ? { or: texts } : texts[0]),
  };
}

async function idsWithFiles(client: ImapFlow, ids: number[]) {
  const found: number[] = [];
  const latest = ids.slice(-MOST_LOOKED_AT);
  if (!latest.length) return found;
  for await (const { uid, bodyStructure } of client.fetch(
    latest,
    { uid: true, bodyStructure: true },
    { uid: true },
  ))
    if (hasFile(bodyStructure)) found.push(uid);
  return found;
}

function recentFromImap(account: ImapAccount, query: RecentQuery) {
  const { limit, isSpam, withFiles } = query;
  const wanted = searchFor(query);
  const idStart = `${account.address}:${isSpam ? SPAM_MARK : ''}`;
  return (isSpam ? withSpam : withInbox)(account, async client => {
    const found = (await client.search(wanted, { uid: true })) || [];
    const ids = withFiles ? await idsWithFiles(client, found) : found;
    const emails: RecentEmail[] = [];
    if (!ids.length) return emails;
    for await (const message of client.fetch(ids.slice(-limit), PARTS, { uid: true })) {
      if (message.internalDate! < (wanted.since as Date)) continue;
      emails.push(await toRecentEmail(idStart, message));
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
