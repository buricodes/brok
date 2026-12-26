import fs from 'node:fs';
import { simpleParser, type ParsedMail } from 'mailparser';
import MailComposer from 'nodemailer/lib/mail-composer/index.js';
import parseAddresses from 'nodemailer/lib/addressparser/index.js';
import { chosenAccounts } from './accounts.ts';
import { sourceOf } from './source.ts';
import { textOf } from './textOf.ts';
import type { DraftRequest, MailFile, MailThread, PreparedMail } from './types.ts';

const FULL_ADDRESS = /^[^@\s,<>"]+@[^@\s,<>"]+\.[^@\s,<>".]+$/;
const MOST_PEOPLE = 50;
const LONGEST_THREAD = 30;
const SHOWN_LENGTH = 80;

export const oneLine = (text: unknown) =>
  String(text || '')
    .replace(/[\r\n]+/g, ' ')
    .trim();

export function people(text: unknown, isNeeded?: boolean) {
  const commas = String(text || '').replace(/[\r\n;]+/g, ',');
  const list = parseAddresses(commas, { flatten: true }).filter(({ address, name }) => address || name);
  const wrong = list.find(({ address }) => !FULL_ADDRESS.test(address || ''));
  if (wrong) {
    const shown = (wrong.address || wrong.name).slice(0, SHOWN_LENGTH);
    throw new Error(`“${shown}” is not a full email address.`);
  }
  if (isNeeded && !list.length) throw new Error('Add who it goes to first.');
  if (list.length > MOST_PEOPLE)
    throw new Error('That is more than 50 people. Send it from your mail app instead.');
  return list;
}

async function answering(id: string) {
  const { account, source } = await sourceOf(id);
  return { account, original: await simpleParser(source) };
}
function writingNew(address?: string) {
  const accounts = chosenAccounts(address);
  if (accounts.length > 1) {
    const names = accounts.map(account => account.address).join(', ');
    throw new Error(`Say which account to draft from: ${names}`);
  }
  return { account: accounts[0]!, original: undefined };
}

function answerSubject(original?: ParsedMail) {
  if (!original) return '';
  const subject = original.subject || '';
  return /^re:/i.test(subject) ? subject : `Re: ${subject}`;
}
function threadOf(original?: ParsedMail): MailThread | null {
  if (!original?.messageId) return null;
  const earlier = ([] as string[]).concat(original.references || []);
  const references = [...earlier, original.messageId].filter(Boolean).slice(-LONGEST_THREAD);
  return { inReplyTo: original.messageId, references };
}

export function withoutSignature(body: string, signature: string) {
  const text = body.trimEnd();
  const name = signature.trim().split('\n')[0]?.trim();
  return name && text.endsWith(`\n${name}`) ? text.slice(0, -name.length).trimEnd() : body;
}

export async function prepare(request: DraftRequest): Promise<PreparedMail> {
  const { account, original } = request.reply_to
    ? await answering(request.reply_to)
    : writingNew(request.account);
  const recipient = request.to || original?.replyTo?.text || original?.from?.text;
  if (!recipient) throw new Error('Who should it go to?');
  const signature = account.signature ?? '';
  return {
    from: account.address,
    to: String(recipient),
    cc: String(request.cc || ''),
    bcc: String(request.bcc || ''),
    subject: request.subject || answerSubject(original),
    body: withoutSignature(String(request.body || ''), signature),
    signature,
    files: [],
    ref: threadOf(original),
  };
}

function toAttachment({ name, path }: MailFile) {
  if (!fs.existsSync(path)) throw new Error(`${name} is not there any more. Remove it or add it again.`);
  return { filename: name, path };
}

export async function compose(mail: PreparedMail, { showsBcc = false } = {}): Promise<Buffer> {
  const attachments = (mail.files || []).map(toAttachment);
  const thread = mail.ref ? { inReplyTo: mail.ref.inReplyTo, references: mail.ref.references } : {};
  const composer = new MailComposer({
    from: mail.from,
    to: people(mail.to, true),
    cc: people(mail.cc),
    bcc: people(mail.bcc),
    subject: oneLine(mail.subject),
    text: textOf(mail),
    messageId: mail.messageId,
    attachments,
    ...thread,
  });
  const letter = composer.compile();
  letter.keepBcc = showsBcc;
  return letter.build();
}
