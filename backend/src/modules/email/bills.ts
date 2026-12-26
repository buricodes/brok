import path from 'node:path';
import type { Bill, Bills } from '../../../shared/foundMail.ts';
import * as Files from '../../lib/files.ts';
import { db, rid } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import { textInPdf } from '../chatFiles/index.ts';
import { accounts } from './repository.ts';
import { copyForMail, fitsInMail } from './cards/attachments.ts';
import { putCard } from './cards/propose.ts';
import { openMail, putFile } from './received.ts';

const FOLDER = path.join(Files.UPLOADS, 'mail', 'bills');
const MOST_BILLS = 30;
const LONGEST = { title: 80, sender: 60, what: 80 };
const CENTS = 100;
const DAY = /^\d{4}-\d\d-\d\d$/;
const NUMBER = /\d[\d.,'’\u00a0\u202f ]*/g;

interface GivenBill {
  id?: unknown;
  file?: unknown;
  sender?: unknown;
  what?: unknown;
  amount?: unknown;
  currency?: unknown;
  due?: unknown;
}
export interface BillsRequest {
  title?: unknown;
  bills?: GivenBill[];
}
type OpenedMail = Awaited<ReturnType<typeof openMail>>;

const short = (text: unknown, longest: number) =>
  String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, longest);

function centsIn(written: string) {
  const number = written.replace(/[^\d.,]/g, '').replace(/[.,]+$/, '');
  const [, whole = '', part = ''] = /^(.*?)(?:[.,](\d{1,2}))?$/.exec(number) ?? [];
  return Number(whole.replace(/\D/g, '')) * CENTS + Number(part.padEnd(2, '0'));
}
export const mentions = (text: string, amount: number) =>
  (text.match(NUMBER) ?? [])
    .flatMap(found => [found, ...found.split(' ')])
    .some(found => centsIn(found) === Math.round(amount * CENTS));

const isDay = (text: string) =>
  DAY.test(text) && new Date(`${text}T12:00:00Z`).toJSON()?.slice(0, text.length) === text;

function amountIn({ amount, what }: GivenBill) {
  const number = Number(amount);
  if (Number.isFinite(number) && number > 0) return Math.round(number * CENTS) / CENTS;
  throw new Error(`“${short(what, LONGEST.what)}” needs an amount as a plain number, like 412.5.`);
}
function currencyIn({ currency }: GivenBill) {
  const code = short(currency, 3).toUpperCase();
  if (/^[A-Z]{3}$/.test(code)) return code;
  throw new Error('Every bill needs a currency code, like CHF or EUR.');
}

function chosenFile({ files }: OpenedMail, wanted: unknown) {
  if (wanted) {
    const file = files.find(({ name }) => name === String(wanted));
    if (file) return file;
    throw new Error(
      `No file called ${String(wanted)}. That email holds: ${files.map(({ name }) => name).join(', ') || 'no files'}.`,
    );
  }
  const pdfs = files.filter(({ name }) => /\.pdf$/i.test(name));
  if (pdfs.length > 1)
    throw new Error(`Say which file is the bill: ${pdfs.map(({ name }) => name).join(', ')}.`);
  return pdfs[0];
}

async function readBill(given: GivenBill, mail: OpenedMail, folder: string): Promise<Bill> {
  const [amount, currency] = [amountIn(given), currencyIn(given)];
  const received = chosenFile(mail, given.file);
  const file = received && (await putFile(received, folder));
  const from = mail.email.from?.value[0];
  const inFile = file && /\.pdf$/i.test(file) ? await textInPdf(file) : '';
  const text = `${mail.email.text ?? ''}\n${inFile}`;
  const due = String(given.due ?? '');
  return {
    sender: short(given.sender || from?.name || from?.address, LONGEST.sender),
    address: from?.address ?? '',
    what: short(given.what || mail.email.subject, LONGEST.what),
    amount,
    currency,
    ...(isDay(due) && { due }),
    ...(file && { file }),
    ...(!mentions(text, amount) && { isUnproven: true }),
  };
}

const byDueDay = (one: Bill, other: Bill) => (one.due ?? '9').localeCompare(other.due ?? '9');

export async function showBills(agentId: string, { title, bills = [] }: BillsRequest) {
  if (!bills.length) throw new Error('There are no bills to show.');
  if (bills.length > MOST_BILLS) throw new Error('Show at most 30 bills at once.');
  const id = rid('bills_');
  const opened = new Map<string, OpenedMail>();
  const list: Bill[] = [];
  for (const given of bills) {
    const email = String(given.id ?? '');
    const mail = opened.get(email) ?? (await openMail(email));
    opened.set(email, mail);
    list.push(await readBill(given, mail, path.join(FOLDER, id, String(list.length))));
  }
  const card: Bills = { title: short(title, LONGEST.title) || 'Bills', list: list.sort(byDueDay) };
  Transcript.append(agentId, { id, kind: 'send-message', message: { type: 'bills-card', bills: card } });
  const unproven = list
    .filter(({ isUnproven }) => isUnproven)
    .map(({ what, amount }) => `${what} (${amount})`);
  const doubt = unproven.length
    ? ` These amounts were not found in the email or its file, so the card asks the user to check them: ${unproven.join(', ')}. Look at them again and say so.`
    : '';
  return `The bills are in this chat with their files, the total and buttons to save or forward them. Do not list them again in your reply.${doubt}`;
}

const inMoney = ({ amount, currency }: Bill) =>
  `${currency} ${amount.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const inDays = (due: string) =>
  new Date(`${due}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
const lineFor = (bill: Bill) =>
  `${bill.sender}, ${bill.what}: ${inMoney(bill)}${bill.due ? `, pay by ${inDays(bill.due)}` : ''}`;

export function forwardBills(agentId: string, cardId: string) {
  const bills = Transcript.find(agentId, cardId)?.body.message?.bills;
  if (!bills) throw new Error('Those bills are not in this chat any more.');
  const account = accounts()[0];
  if (!account) throw new Error('No email account is connected.');
  const id = rid('mail_');
  const files = bills.list.flatMap(({ file }) => (file ? [copyForMail(id, file)] : []));
  putCard(
    agentId,
    id,
    {
      from: account.address,
      to: db.settings.billsGoTo ?? '',
      cc: '',
      bcc: '',
      subject: bills.title,
      body: `Hello,\n\nHere are the bills:\n\n${bills.list.map(lineFor).join('\n')}`,
      signature: account.signature ?? '',
      files: fitsInMail(files),
      ref: null,
    },
    true,
  );
}
