import { now } from '../../../lib/store.ts';
import * as Email from '../../email/index.ts';
import type { Mail } from '../../routines/types.ts';
import { short } from '../texts.ts';
import type { Reading, Watch } from '../types.ts';

const OVERLAP_MS = 5000;

const includes = (text: unknown, words: string) =>
  String(text || '')
    .toLowerCase()
    .includes(String(words).toLowerCase());

const fits = ({ from, words }: Watch, mail: Mail) =>
  (!from || includes(mail.from, from)) &&
  (!words || includes(`${mail.subject} ${mail.snippet || ''}`, words));

function toItem({ id, from, subject }: Mail) {
  const sender = String(from).replace(/<.*/, '') || from;
  return { key: id, text: `${short(sender, 40)}: ${short(subject, 120)}` };
}

export async function readEmails(watch: Watch): Promise<Reading> {
  const lookedAt = now() - OVERLAP_MS;
  const account = (watch as { account?: string }).account || undefined;
  const mails = (await Email.newSince({ account, since: watch.seen?.at ?? now() })) as Mail[];
  const fitting = mails.filter(mail => fits(watch, mail));
  return {
    items: fitting.map(toItem),
    text: '',
    until: Math.max(lookedAt, ...fitting.map(({ at }) => +new Date(at))),
  };
}
