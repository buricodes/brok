import type { FetchMessageObject } from 'imapflow';
import { simpleParser, type AddressObject } from 'mailparser';
import { chosenAccounts, cleanAddress } from './accounts.ts';
import { sourceFromAppleMail } from './appleMail.ts';
import { passwordRefused, withInbox } from './imap.ts';
import { newestFirst, recentIn } from './recent.ts';
import { accounts } from './repository.ts';
import type { EmailAccount, ReadRequest, RecentEmail, RecentQuery } from './types.ts';

const [USUAL_HOURS, MOST_HOURS] = [24, 720];
const [USUAL_EMAILS, MOST_EMAILS] = [40, 100];
const LONGEST_LIST = 60_000;
const LONGEST_EMAIL = 15_000;

const inWords = (date: Date | string) =>
  new Date(date).toLocaleString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });

function lineOf({ id, at, unread, from, subject, snippet }: RecentEmail) {
  const mark = unread ? ' (unread)' : '';
  const piece = snippet ? `\n  ${snippet}` : '';
  return `- [${id}] ${inWords(at)}${mark} from ${from}: ${subject}${piece}`;
}

async function readAccount(account: EmailAccount, query: RecentQuery) {
  try {
    const emails = await recentIn(account, query);
    emails.sort(newestFirst);
    const unread = emails.filter(email => email.unread).length;
    const lines = emails.map(lineOf).join('\n') || 'Nothing new.';
    return `## ${account.address} (${emails.length} in the last ${query.hours}h, ${unread} unread)\n${lines}`;
  } catch (error) {
    const reason = passwordRefused(error)
      ? 'the password stopped working, so it needs reconnecting with connect_email'
      : (error as Error).message;
    return `## ${account.address}\nCould not read it: ${reason}`;
  }
}

export async function read({ account, hours, unread_only: unreadOnly, limit }: ReadRequest) {
  const query = {
    hours: Math.min(MOST_HOURS, Math.max(1, Number(hours) || USUAL_HOURS)),
    unreadOnly: !!unreadOnly,
    limit: Math.min(MOST_EMAILS, Math.max(1, Number(limit) || USUAL_EMAILS)),
  };
  const parts = await Promise.all(chosenAccounts(account).map(one => readAccount(one, query)));
  return parts.join('\n\n').slice(0, LONGEST_LIST);
}

function splitId(id: unknown) {
  const text = String(id);
  const colon = text.lastIndexOf(':');
  const address = cleanAddress(text.slice(0, colon));
  const account = accounts().find(known => known.address === address);
  if (!account || colon < 0) throw new Error('Unknown email id. Use an id from read_email.');
  return { account, key: text.slice(colon + 1) };
}

export async function sourceOf(id: unknown) {
  const { account, key } = splitId(id);
  if (account.route === 'mail') return { account, source: await sourceFromAppleMail(key) };
  const source = await withInbox(account, async client => {
    const message = await client.fetchOne(key, { source: true }, { uid: true });
    return (message as FetchMessageObject | undefined)?.source;
  });
  if (!source) throw new Error('That email is no longer in the inbox.');
  return { account, source };
}

const peopleIn = (people?: AddressObject | AddressObject[]) =>
  [people ?? []]
    .flat()
    .map(({ text }) => text)
    .join(', ');

export async function openEmail({ id }: { id?: string }) {
  const { source } = await sourceOf(id);
  const email = await simpleParser(source);
  const files = (email.attachments || [])
    .filter(file => file.contentDisposition !== 'inline')
    .map(file => file.filename)
    .filter(Boolean);
  const head = [
    `From: ${email.from?.text || ''}`,
    `To: ${peopleIn(email.to)}`,
    email.cc ? `Cc: ${peopleIn(email.cc)}` : '',
    `Date: ${email.date ? inWords(email.date) : ''}`,
    `Subject: ${email.subject || ''}`,
    files.length ? `Attachments: ${files.join(', ')}` : '',
  ].filter(Boolean);
  const text = String(email.text || '')
    .trim()
    .slice(0, LONGEST_EMAIL);
  return [...head, '', text].join('\n');
}
