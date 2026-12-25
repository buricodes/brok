import type { Condition, Mail } from './types.ts';

const MOST_ENTRIES = 12;
const LONGEST_ENTRY = 80;
const LETTER = /[\p{L}\p{N}]/u;
const DOMAIN = /^[\w-]+(\.[\w-]+)+$/;

const entriesOf = (given: unknown) =>
  ([] as unknown[])
    .concat(given ?? [])
    .flatMap(each => String(each).split(/[,\n]/))
    .map(each => each.replace(/\s+/g, ' ').trim().slice(0, LONGEST_ENTRY))
    .filter(Boolean)
    .slice(0, MOST_ENTRIES);

const plain = (text: unknown) =>
  String(text || '')
    .normalize('NFKC')
    .toLowerCase();
export const addressOf = (sender: string | undefined) =>
  plain(String(sender || '').match(/<([^<>]+)>\s*$/)?.[1] || sender).trim();

export function clean(given: unknown): Condition | null {
  if (!given) return null;
  const asked: Record<string, unknown> = typeof given === 'string' ? JSON.parse(given) : given;
  const from = entriesOf(asked.from);
  const about = entriesOf(asked.about);
  const condition: Condition = {
    ...(asked.known ? { known: true } : {}),
    ...(from.length ? { from } : {}),
    ...(about.length ? { about } : {}),
    ...(asked.file ? { file: true } : {}),
  };
  return Object.keys(condition).length ? condition : null;
}

function startsAWord(text: string, at: number) {
  return !LETTER.test(text[at - 1] || ' ');
}
function hasWord(given: string | undefined, wanted: string) {
  const text = plain(given);
  const word = plain(wanted);
  if (!word) return false;
  const startsWithLetter = /^[\p{L}\p{N}]/u.test(word);
  for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1))
    if (!startsWithLetter || startsAWord(text, at)) return true;
  return false;
}

function isFrom(sender: string | undefined, wanted: string) {
  const name = plain(wanted).replace(/^@/, '');
  const address = addressOf(sender);
  if (name.includes('@')) return address === name;
  if (DOMAIN.test(name)) return address.endsWith(`@${name}`) || address.endsWith(`.${name}`);
  return hasWord(sender, name);
}

export function mail(when: Condition | null | undefined, email: Mail, known?: Set<string> | null) {
  if (!when) return true;
  if (when.known && known && !known.has(addressOf(email.from))) return false;
  if (when.from && !when.from.some(wanted => isFrom(email.from, wanted))) return false;
  if (when.file && email.file === false) return false;
  return !when.about || when.about.some(word => hasWord(`${email.subject} ${email.snippet || ''}`, word));
}
export const call = (when: Condition | null | undefined, text: string) =>
  !when?.about || when.about.some(word => hasWord(text, word));

const either = (words: string[]) =>
  words.length > 1 ? `${words.slice(0, -1).join(', ')} or ${words.at(-1)}` : words[0];

function senderWords({ from, known }: Condition) {
  if (from) return `from ${either(from)}`;
  return known ? 'from someone you have written to' : '';
}
export function say(when?: Condition | null) {
  if (!when) return '';
  const about = when.about ? `about ${either(when.about.map(word => `“${word}”`))}` : '';
  return [senderWords(when), when.file ? 'with a file' : '', about].filter(Boolean).join(', ');
}
