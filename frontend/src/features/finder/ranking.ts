import type { Group, Thing } from './things.ts';

const ORDER: Group[] = ['Bots', 'Do', 'Go to', 'Settings', 'Said in a chat', 'Ask'];
const MOST: Partial<Record<Group, number>> = {
  Bots: 6,
  Do: 5,
  'Go to': 4,
  Settings: 5,
  'Said in a chat': 8,
};
const BOT_FIRST = 0.5;

export const flat = (text = '') => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export const wordsIn = (typed: string) => flat(typed).split(/\s+/).filter(Boolean);

const startsAWord = (name: string, word: string) =>
  new RegExp(`(^|[^\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u').test(name);

function scoreOfWord(word: string, name: string, about: string) {
  if (name.startsWith(word)) return 6;
  if (startsAWord(name, word)) return 4;
  if (name.includes(word)) return 2;
  return about.includes(word) ? 1 : 0;
}

export function scoreOf(thing: Thing, words: string[]) {
  const name = flat(thing.name);
  const about = flat(`${thing.also ?? ''} ${thing.note ?? ''}`);
  const scores = words.map(word => scoreOfWord(word, name, about));
  if (scores.includes(0)) return 0;
  return scores.reduce<number>((sum, score) => sum + score, 0) + (thing.group === 'Bots' ? BOT_FIRST : 0);
}

export function rankThings(things: Thing[], words: string[], said: Thing[]) {
  const ranked = things
    .map(thing => ({ thing, score: scoreOf(thing, words) }))
    .filter(({ score }) => score)
    .sort((one, other) => other.score - one.score);
  const inGroup = (group: Group) =>
    group === 'Said in a chat'
      ? said.map(thing => ({ thing, score: 0 }))
      : ranked.filter(({ thing }) => thing.group === group);
  return ORDER.map((group, order) => ({ group, order, found: inGroup(group) }))
    .filter(({ found }) => found.length)
    .sort((one, other) => isSaid(one) - isSaid(other) || best(other) - best(one) || one.order - other.order)
    .flatMap(({ group, found }) => found.slice(0, MOST[group]).map(({ thing }) => thing));
}

const isSaid = ({ group }: { group: Group }) => Number(group === 'Said in a chat');
const best = ({ found }: { found: { score: number }[] }) => found[0]?.score ?? 0;

export function markWords(name: string, typed: string) {
  const letters = [...name];
  const low = letters.map(letter => flat(letter)[0] ?? ' ').join('');
  const isHit = letters.map(() => false);
  for (const word of wordsIn(typed)) {
    const at = low.indexOf(word);
    if (at >= 0) isHit.fill(true, at, at + word.length);
  }
  const parts: { text: string; isMarked: boolean }[] = [];
  letters.forEach((letter, place) => {
    const isMarked = isHit[place] ?? false;
    const last = parts.at(-1);
    if (last?.isMarked === isMarked) last.text += letter;
    else parts.push({ text: letter, isMarked });
  });
  return parts;
}
