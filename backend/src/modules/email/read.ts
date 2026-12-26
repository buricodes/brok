import { simpleParser, type AddressObject } from 'mailparser';
import { chosenAccounts } from './accounts.ts';
import { passwordRefused } from './imap.ts';
import { filesOf, textsOf } from './received.ts';
import { newestFirst, recentIn } from './recent.ts';
import { sourceOf } from './source.ts';
import type { EmailAccount, ReadRequest, RecentEmail, RecentQuery } from './types.ts';

const [USUAL_HOURS, MOST_HOURS] = [24, 720];
const FURTHEST_HOURS = 17_520;
const HOUR_MS = 3600_000;
const MOST_WORDS = 8;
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

function lineOf({ id, at, unread, from, subject, snippet, file }: RecentEmail) {
  const mark = `${unread ? ' (unread)' : ''}${file ? ' (has files)' : ''}`;
  const piece = snippet ? `\n  ${snippet}` : '';
  return `- [${id}] ${inWords(at)}${mark} from ${from}: ${subject}${piece}`;
}

async function readAccount(account: EmailAccount, query: RecentQuery) {
  try {
    const emails = await recentIn(account, query);
    emails.sort(newestFirst);
    const unread = emails.filter(email => email.unread).length;
    const lines = emails.map(lineOf).join('\n') || 'Nothing new.';
    const partly =
      account.route === 'mail' && query.find?.length
        ? '\nOnly senders, subjects and first lines could be searched here, so say that something may be missing.'
        : '';
    const place = query.isSpam ? 'spam of ' : '';
    return `## ${place}${account.address} (${emails.length} in the last ${query.hours}h, ${unread} unread)${partly}\n${lines}`;
  } catch (error) {
    const reason = passwordRefused(error)
      ? 'the password stopped working, so it needs reconnecting with connect_email'
      : (error as Error).message;
    return `## ${account.address}\nCould not read it: ${reason}`;
  }
}

function dateIn(given: unknown, name: string) {
  if (!given) return undefined;
  const date = new Date(String(given));
  if (Number.isNaN(date.getTime())) throw new Error(`${name} must be a date like 2026-12-01.`);
  return date;
}

function hoursIn({ hours, since }: ReadRequest) {
  const from = dateIn(since, 'since');
  if (from) return Math.min(FURTHEST_HOURS, Math.max(1, Math.ceil((Date.now() - from.getTime()) / HOUR_MS)));
  return Math.min(MOST_HOURS, Math.max(1, Number(hours) || USUAL_HOURS));
}

const wordsIn = (find: unknown) =>
  [find ?? []]
    .flat()
    .map(word => String(word).trim())
    .filter(Boolean)
    .slice(0, MOST_WORDS);

export async function read(request: ReadRequest) {
  const { account, limit, from } = request;
  const query: RecentQuery = {
    hours: hoursIn(request),
    before: dateIn(request.before, 'before'),
    unreadOnly: !!request.unread_only,
    limit: Math.min(MOST_EMAILS, Math.max(1, Number(limit) || USUAL_EMAILS)),
    find: wordsIn(request.find),
    from: from ? String(from) : undefined,
    withFiles: !!request.with_files,
    isSpam: request.folder === 'spam',
  };
  const parts = await Promise.all(chosenAccounts(account).map(one => readAccount(one, query)));
  return parts.join('\n\n').slice(0, LONGEST_LIST);
}

const peopleIn = (people?: AddressObject | AddressObject[]) =>
  [people ?? []]
    .flat()
    .map(({ text }) => text)
    .join(', ');

export async function openEmail({ id }: { id?: string }) {
  const { source } = await sourceOf(id);
  const email = await simpleParser(source);
  const files = filesOf(email);
  const head = [
    `From: ${email.from?.text || ''}`,
    `To: ${peopleIn(email.to)}`,
    email.cc ? `Cc: ${peopleIn(email.cc)}` : '',
    `Date: ${email.date ? inWords(email.date) : ''}`,
    `Subject: ${email.subject || ''}`,
    files.length ? `Attachments: ${files.map(({ name }) => name).join(', ')}` : '',
  ].filter(Boolean);
  const text = String(email.text || '')
    .trim()
    .slice(0, LONGEST_EMAIL);
  return [...head, '', text, ...(await textsOf(files))].join('\n');
}
