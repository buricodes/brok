import type { ImapFlow } from 'imapflow';
import type { MailPlace, RealMail, SpamFinds } from '../../../shared/foundMail.ts';
import { db, rid, save } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import type { Row } from '../../types/data.ts';
import { sendingAccount } from './accounts.ts';
import { tellBot } from './cards/card.ts';
import { spamFolder, withFolder, withImap } from './imap.ts';
import { newestFirst, recentIn, SPAM_MARK } from './recent.ts';
import { accounts } from './repository.ts';
import type { ImapAccount, RecentEmail } from './types.ts';

const HOURS = 720;
const MOST_LINES = 120;
const LONGEST = { subject: 90, why: 160 };
const PERSON = /^"?(.*?)"? <([^>]+)>$/;

export const WEEKLY_LOOK = {
  name: 'Real emails in spam',
  schedule: '0 9 * * 1',
  prompt:
    'Look through the spam folder of the last 7 days with read_email (folder "spam", hours 168). Open what might be real. If something is really meant for the user, show it with show_real_spam and tell them with notify_user. If nothing is, end without writing anything.',
};

interface WeeklyLook {
  isOn: (agentId: string) => boolean;
  start: (agentId: string) => unknown;
}
let weekly: WeeklyLook = { isOn: () => true, start: () => {} };
export const setWeeklyLook = (look: WeeklyLook) => {
  weekly = look;
};

export interface SpamRequest {
  real?: { id?: unknown; why?: unknown }[];
}

function toRealMail(email: RecentEmail, why: string): RealMail {
  const [, name, address] = PERSON.exec(email.from ?? '') ?? [];
  if (!email.messageId) throw new Error(`“${email.subject}” cannot be moved, so leave it out.`);
  return {
    email: email.id,
    messageId: email.messageId,
    sender: name || address || email.from || '',
    address: address ?? email.from ?? '',
    at: new Date(email.at).getTime(),
    subject: email.subject.slice(0, LONGEST.subject),
    why: why.replace(/\s+/g, ' ').trim().slice(0, LONGEST.why),
    place: 'spam',
  };
}

async function spamAround(ids: string[]) {
  const query = { hours: HOURS, unreadOnly: false, limit: MOST_LINES, isSpam: true };
  const readable = accounts().filter(({ address }) => ids.some(id => id.startsWith(`${address}:`)));
  const lists = await Promise.all(readable.map(account => recentIn(account, query)));
  return lists.flat().sort(newestFirst);
}

export async function showRealSpam(agentId: string, { real = [] }: SpamRequest) {
  if (!real.length)
    throw new Error('Nothing to show. Tell the user in a line that nothing real was in spam.');
  const spam = await spamAround(real.map(({ id }) => String(id)));
  const finds = real.map(({ id, why }) => {
    const email = spam.find(each => each.id === id);
    if (!email) throw new Error(`${String(id)} is not in the spam folder. Use ids from read_email.`);
    return toRealMail(email, String(why ?? ''));
  });
  const isReal = new Set(finds.map(({ email }) => email));
  const lines = spam
    .filter(({ id }, place) => place < MOST_LINES || isReal.has(id))
    .map(({ id, subject }) => ({
      subject: subject.slice(0, LONGEST.subject),
      ...(isReal.has(id) && { email: id }),
    }));
  const card: SpamFinds = {
    lines,
    real: finds,
    ...((weekly.isOn(agentId) || db.settings.noWeeklySpam) && { weekly: 'already' }),
  };
  Transcript.append(agentId, {
    id: rid('spam_'),
    kind: 'send-message',
    message: { type: 'spam-card', spam: card },
  });
  return 'The real emails are in this chat, with a button to move each one to the inbox. Nothing is moved until the user presses it. Do not list them again in your reply.';
}

function findCard(agentId: string, id: string) {
  const row = Transcript.find(agentId, id);
  const spam = row?.body.message?.spam;
  if (!row || !spam) throw new Error('Those emails are not in this chat any more.');
  return { row, spam };
}
function change(agentId: string, row: Row, news: Partial<SpamFinds>) {
  const spam = { ...row.body.message!.spam!, ...news };
  Transcript.update(agentId, row, { message: { type: 'spam-card', spam } });
}

async function uidOf(client: ImapFlow, { email, messageId, subject }: RealMail) {
  const hits = (await client.search({ header: { 'message-id': messageId } }, { uid: true })) || [];
  const same: number[] = [];
  if (hits.length)
    for await (const { uid, envelope } of client.fetch(hits, { uid: true, envelope: true }, { uid: true }))
      if (envelope?.messageId === messageId) same.push(uid);
  if (!same.length) throw new Error(`“${subject}” is not there any more. It may have been moved or deleted.`);
  const shown = same.find(uid => email.endsWith(`:${SPAM_MARK}${uid}`));
  if (same.length > 1 && !shown)
    throw new Error(`“${subject}” is there more than once, so nothing was moved. Move it in your mail app.`);
  return shown ?? same[0]!;
}

async function moveOne(account: ImapAccount, mail: RealMail, place: MailPlace) {
  await withImap(account, async client => {
    const spam = await spamFolder(client);
    if (!spam) throw new Error('No spam folder found on this account.');
    const [from, to] = place === 'inbox' ? [spam.path, 'INBOX'] : ['INBOX', spam.path];
    await withFolder(client, from, async () => {
      const uid = await uidOf(client, mail);
      if (!(await client.messageMove([uid], to, { uid: true })))
        throw new Error(`The mail server did not move “${mail.subject}”.`);
    });
  });
}

const accountOf = ({ email }: RealMail) => sendingAccount(email.slice(0, email.lastIndexOf(':')));

export async function moveReal(agentId: string, id: string, emails: string[], place: MailPlace) {
  const wanted = findCard(agentId, id).spam.real.filter(
    mail => emails.includes(mail.email) && mail.place !== place,
  );
  for (const mail of wanted) {
    const account = accountOf(mail);
    if (account.route !== 'imap') throw new Error('Emails in Apple Mail cannot be moved yet.');
    await moveOne(account, mail, place);
    const { row, spam } = findCard(agentId, id);
    const real = spam.real.map(each => (each.email === mail.email ? { ...each, place } : each));
    change(agentId, row, { real });
    tellBot(
      agentId,
      `the user moved one of the emails you showed to the ${place === 'inbox' ? 'inbox' : 'spam folder'}.`,
    );
  }
}

export function leaveSpam(agentId: string, id: string) {
  change(agentId, findCard(agentId, id).row, { isLeft: true });
}

export function answerWeekly(agentId: string, id: string, isWanted: boolean) {
  const { row, spam } = findCard(agentId, id);
  if (spam.weekly) return;
  if (isWanted && !weekly.isOn(agentId)) weekly.start(agentId);
  if (!isWanted) db.settings.noWeeklySpam = true;
  save();
  change(agentId, row, { weekly: isWanted ? 'yes' : 'no' });
}
