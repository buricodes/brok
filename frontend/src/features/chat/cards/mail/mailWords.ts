import type { Mail } from '@shared/mailCard.ts';

const KB = 1024;
const MB = KB * KB;
const PERSON = /^"?(.*?)"?\s*<([^<>]+)>$/;
const MAIL_PROVIDERS =
  /^(gmail|googlemail|outlook|hotmail|live|msn|icloud|me|mac|yahoo|gmx|proton|protonmail|aol|web|fastmail|bluewin)\./;

export interface Person {
  name: string;
  address: string;
}

export const sizeInWords = (bytes: number) =>
  bytes < MB ? `${Math.max(1, Math.round(bytes / KB))} KB` : `${(bytes / MB).toFixed(1)} MB`;

function toPerson(text: string): Person {
  const [, name = '', address = text] = PERSON.exec(text) ?? [];
  return { name: name.trim(), address: address.trim() };
}

export const peopleIn = (line = '') =>
  (line.match(/(?:"[^"]*"|[^,;"])+/g) ?? [])
    .map(part => part.trim())
    .filter(Boolean)
    .map(toPerson);

export function namesIn(line: string) {
  const [first, ...others] = peopleIn(line);
  if (!first) return '';
  const name = first.name || first.address;
  if (!others.length) return name;
  return `${name} and ${others.length === 1 ? '1 other' : `${others.length} others`}`;
}

export function domainOf(address: string) {
  const domain = address.split('@')[1]?.toLowerCase() ?? '';
  return MAIL_PROVIDERS.test(domain) ? '' : domain;
}

export function initialsOf(name: string) {
  const words = name.match(/[\p{L}\p{N}]+/gu) ?? [];
  return words
    .slice(0, name.includes('@') ? 1 : 2)
    .map(word => [...word][0]?.toUpperCase())
    .join('');
}

function timeOf(at?: number) {
  if (!at) return '';
  const date = new Date(at);
  const isToday = date.toDateString() === new Date().toDateString();
  const day = isToday ? {} : ({ day: 'numeric', month: 'short' } as const);
  return date.toLocaleString('en-GB', { ...day, hour: '2-digit', minute: '2-digit' });
}

export function resultOf({ status, where, to, sentAt }: Mail) {
  switch (status) {
    case 'sending':
      return { title: `Sending to ${namesIn(to)}` };
    case 'keeping':
      return { title: 'Keeping it in your Drafts' };
    case 'sent':
      return { title: `Sent to ${namesIn(to)}`, time: timeOf(sentAt) };
    case 'kept':
      return where === 'mail'
        ? { title: 'Open in Mail', words: 'It goes out when you press Send there.' }
        : { title: 'Kept in your Drafts' };
    default:
      return { title: `Sending to ${namesIn(to)}` };
  }
}
