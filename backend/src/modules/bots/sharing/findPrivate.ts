import crypto from 'node:crypto';
import os from 'node:os';
import type { Agent } from '../../../types/data.ts';
import { ownerName } from '../repository.ts';
import type { FoundPrivate, PrivateKind, PrivateText, SharedText } from '../types.ts';
import { askModel } from './askModel.ts';
import { INSTEAD, SURE_SIGNS } from './privateKinds.ts';
import { sharedTexts } from './sharedTexts.ts';
import { oneLine } from './tidy.ts';

interface Place {
  where: string;
  text: string;
  from: number;
  matched: string;
  more: number;
}

const MOST_SHOWN = 60;
const AROUND = 60;
const HIT_LENGTH = 80;
const KEY_START = 4;
const SHORTEST_KEY_PART = 8;
const SHORTEST_LEFTOVER = 12;

const idOf = (text: string) =>
  crypto.createHash('sha1').update(text.toLowerCase()).digest('hex').slice(0, 12);
function wholeWords(text: string) {
  const words = text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  return new RegExp(`(?<![\\p{L}\\p{N}])${words}(?![\\p{L}\\p{N}])`, 'giu');
}

async function everythingPrivate(bot: Agent, texts: SharedText[]) {
  const found = new Map<string, PrivateText>();
  const add = (text: string, kind: PrivateKind) => {
    const id = idOf(text);
    if (!found.has(id)) found.set(id, { id, text, kind });
  };
  for (const { text } of texts)
    for (const [kind, sign] of SURE_SIGNS) for (const [match] of text.matchAll(sign)) add(match, kind);
  const owner = oneLine(ownerName(), 40);
  const login = os.userInfo().username;
  if (owner.length > 2) add(owner, 'person');
  if (login.length > 3) add(login, 'person');
  const notPrivate = [bot.name.toLowerCase(), 'brok', 'claude', 'user', 'the user', 'you'];
  const hints = await askModel(texts.map(({ text }) => text));
  for (const { text, kind } of hints.found) if (!notPrivate.includes(text.toLowerCase())) add(text, kind);
  return { ok: hints.ok, all: [...found.values()] };
}

function placeOf(wanted: string, texts: SharedText[]): Place | null {
  const matches = texts.flatMap(({ where, text }) =>
    [...text.matchAll(wholeWords(wanted))].map(match => ({
      where,
      text,
      from: match.index,
      matched: match[0],
    })),
  );
  if (matches[0]) return { ...matches[0], more: matches.length - 1 };
  const inside = texts.find(({ text }) => text.includes(wanted));
  if (!inside) return null;
  return { ...inside, from: inside.text.indexOf(wanted), matched: wanted, more: 0 };
}

const flat = (text: string) => text.replace(/\s+/g, ' ');
function describe({ id, kind, text }: PrivateText, place: Place): FoundPrivate {
  const until = place.from + place.matched.length;
  const before = place.text.slice(Math.max(0, place.from - AROUND), place.from);
  const after = place.text.slice(until, until + AROUND);
  return {
    id,
    kind,
    text,
    where: place.where,
    more: place.more,
    before: flat(before.slice(before.lastIndexOf('\n') + 1)).trimStart(),
    hit: kind === 'key' ? `${text.slice(0, KEY_START)}…` : flat(place.matched).slice(0, HIT_LENGTH),
    after: flat(after.split('\n')[0]!).trimEnd(),
  };
}

function hideKey(text: string, key: string) {
  for (let length = key.length; length >= SHORTEST_KEY_PART; length--) {
    const start = key.slice(0, length);
    if (text.includes(start)) return text.replaceAll(start, `${key.slice(0, KEY_START)}…`);
    const end = key.slice(-length);
    if (text.includes(end)) return text.replaceAll(end, '…');
  }
  return text;
}

export async function findPrivate(bot: Agent): Promise<{ ok: boolean; found: FoundPrivate[] }> {
  const texts = sharedTexts(bot);
  const { ok, all } = await everythingPrivate(bot, texts);
  const keys = all.filter(({ kind }) => kind === 'key').map(({ text }) => text);
  const withoutKeys = (text: string) => keys.reduce(hideKey, text);
  const found = all.flatMap(one => {
    const place = placeOf(one.text, texts);
    if (!place) return [];
    const shown = describe(one, place);
    return [{ ...shown, before: withoutKeys(shown.before), after: withoutKeys(shown.after) }];
  });
  const keysFirst = found.sort((one, other) => Number(other.kind === 'key') - Number(one.kind === 'key'));
  return { ok, found: keysFirst.slice(0, MOST_SHOWN) };
}

function withoutPieces(text: string, key: string) {
  let left = text;
  for (let length = key.length - 1; length >= SHORTEST_LEFTOVER; length--)
    for (const piece of [key.slice(0, length), key.slice(-length)])
      left = left.replaceAll(piece, INSTEAD.key);
  return left;
}

export function cleanerFor(found: FoundPrivate[], keep: unknown[]) {
  const leftOut = found
    .filter(({ id, kind }) => kind === 'key' || !keep.includes(id))
    .sort((one, other) => other.text.length - one.text.length);
  const keys = leftOut.filter(({ kind }) => kind === 'key').map(({ text }) => text);
  return (given: unknown) => {
    const cleaned = leftOut.reduce(
      (text, { text: secret, kind }) =>
        text.replace(wholeWords(secret), INSTEAD[kind]).replaceAll(secret, INSTEAD[kind]),
      String(given ?? ''),
    );
    return keys.reduce(withoutPieces, cleaned);
  };
}
