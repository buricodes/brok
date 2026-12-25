import type { Condition, TriedEmail } from '@shared/routines.ts';
import { either, quoted } from '../words.ts';

export const ABOUT: [text: string, about: string[] | undefined][] = [
  ['about anything', undefined],
  ['about an invoice', ['invoice', 'receipt', 'payment due']],
  ['about a meeting', ['meeting', 'appointment', 'call', 'reschedule']],
  ['about an order', ['order', 'delivery', 'shipped', 'parcel']],
];

export const SAVES_THE_FILE = 'saves the file and tells me what is in it';
export const DOES = [
  'tells me what it says in one line',
  SAVES_THE_FILE,
  'writes me a reply to check',
  'puts it on my list',
] as const;

const MOST_SENDERS = 6;

export const senderInWords = (when: Condition | null) => {
  if (when?.from) return `from ${either(when.from)}`;
  return when?.known ? 'from someone I know' : 'from anyone';
};

export const fileInWords = (when: Condition | null) =>
  when?.file ? 'with a file' : 'with or without a file';

export function subjectInWords(when: Condition | null) {
  const about = when?.about;
  const usual = ABOUT.find(([, words]) => words?.join('|') === about?.join('|'));
  return usual ? usual[0] : `about ${quoted(about ?? [])}`;
}

export function withChange(when: Condition | null, change: Condition): Condition | null {
  const next: Condition = {};
  const { from, known, file, about } = { ...when, ...change };
  if (from) next.from = from;
  if (known) next.known = known;
  if (file) next.file = file;
  if (about) next.about = about;
  return Object.keys(next).length ? next : null;
}

export const nameOfSender = (from: string) =>
  from.replace(/\s*<[^>]*>\s*$/, '').replace(/^"|"$/g, '') || from;
export const addressOfSender = (from: string) => /<([^<>]+)>\s*$/.exec(from)?.[1] ?? from;

export interface Sender {
  name: string;
  address: string;
}

export function commonSenders(emails: TriedEmail[]): Sender[] {
  const counted = new Map<string, Sender & { count: number }>();
  for (const { from } of emails) {
    const address = addressOfSender(from ?? '');
    const known = counted.get(address) ?? { name: nameOfSender(from ?? ''), address, count: 0 };
    counted.set(address, { ...known, count: known.count + 1 });
  }
  return [...counted.values()].sort((one, other) => other.count - one.count).slice(0, MOST_SENDERS);
}

export function isCallAbout(when: Condition | null, text: string) {
  const words = when?.about ?? [];
  return !words.length || words.some(word => text.toLowerCase().includes(word.toLowerCase()));
}

export const resultInWords = (hits: number, tried: string) =>
  `${hits || 'None'} of ${tried} would have started it`;
