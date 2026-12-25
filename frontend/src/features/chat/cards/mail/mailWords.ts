import type { Mail } from '@shared/mailCard.ts';

const KB = 1024;
const MB = KB * KB;

export const sizeInWords = (bytes: number) =>
  bytes < MB ? `${Math.max(1, Math.round(bytes / KB))} KB` : `${(bytes / MB).toFixed(1)} MB`;

export const bareAddresses = (people = '') => people.replace(/[^<>,]*<([^>]+)>/g, '$1').trim();

function sentTime(at?: number) {
  if (!at) return '';
  const date = new Date(at);
  const isToday = date.toDateString() === new Date().toDateString();
  const day = isToday ? {} : ({ day: 'numeric', month: 'short' } as const);
  return `, ${date.toLocaleString('en-GB', { ...day, hour: '2-digit', minute: '2-digit' })}`;
}

function sentWords({ to, sentAt, refused }: Mail) {
  const problem = refused?.length ? `These addresses were refused: ${refused.join(', ')}.` : '';
  return `To ${bareAddresses(to)}${sentTime(sentAt)}. ${problem}`;
}

export function resultOf(mail: Mail): [title: string, words: string] | null {
  const isInMail = mail.where === 'mail';
  switch (mail.status) {
    case 'sending':
      return ['Sending', `To ${bareAddresses(mail.to)}`];
    case 'keeping':
      return ['Keeping it in your Drafts', mail.subject];
    case 'sent':
      return ['Sent', sentWords(mail)];
    case 'kept':
      return isInMail
        ? ['Open in Mail', 'It goes out when you press Send there.']
        : ['Kept in your Drafts', 'You can send it later from any mail app.'];
    case 'unsure':
      return ['Not sure it went out', mail.fault ?? ''];
    default:
      return null;
  }
}
