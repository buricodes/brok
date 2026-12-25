import type { SuggestedBot, Topic } from '@shared/helpers.ts';
import type { Week, WelcomeState } from '../desk/state.ts';

export interface Piece {
  text: string;
  from: number;
  topic?: Topic;
}

interface Hit {
  topic: Topic;
  from: number;
  to: number;
}

const patterns = new Map<string, RegExp>();

function patternOf(words: string) {
  const known = patterns.get(words) ?? new RegExp(words, 'i');
  patterns.set(words, known);
  return known;
}

export function hitsIn(text: string, topics: Topic[]) {
  const hits: Hit[] = [];
  for (const topic of topics) {
    const found = patternOf(topic.words).exec(text);
    if (!found?.[0]) continue;
    const from = found.index;
    const to = from + found[0].length;
    if (!hits.some(hit => from < hit.to && to > hit.from)) hits.push({ topic, from, to });
  }
  return hits.sort((one, other) => one.from - other.from);
}

export function piecesOf(text: string, topics: Topic[]): Piece[] {
  const pieces: Piece[] = [];
  let at = 0;
  for (const { topic, from, to } of hitsIn(text, topics)) {
    pieces.push({ text: text.slice(at, from), from: at }, { text: text.slice(from, to), from, topic });
    at = to;
  }
  return [...pieces, { text: text.slice(at), from: at }];
}

export function chosenTopics({ week, topics }: Pick<WelcomeState, 'week' | 'topics'>) {
  const here = new Set([...hitsIn(week.text, topics).map(hit => hit.topic.id), ...week.picked]);
  return topics.filter(topic => here.has(topic.id) && !week.off.includes(topic.id));
}

export interface QuotePiece {
  text: string;
  bot?: SuggestedBot;
}

export function quoteOf({ text }: Pick<Week, 'text'>, bots: SuggestedBot[]): QuotePiece[] {
  const said = text.trim();
  const places = bots
    .map(bot => ({ bot, from: bot.because ? said.indexOf(bot.because) : -1 }))
    .filter(place => place.from >= 0)
    .sort((one, other) => one.from - other.from);
  const pieces: QuotePiece[] = [];
  let at = 0;
  for (const { bot, from } of places) {
    if (from < at) continue;
    pieces.push({ text: said.slice(at, from) }, { text: bot.because, bot });
    at = from + bot.because.length;
  }
  return pieces.length ? [...pieces, { text: said.slice(at) }] : [];
}

export const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

export const namesTogether = (names: string[]) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

export const isEnoughText = (text: string) => text.trim().length > 8;

export function footOf(week: Week, count: number, canThink: boolean): [note: string, button: string] {
  const isEnough = isEnoughText(week.text) && canThink;
  if (week.note) return [week.note, count || isEnough ? 'Try again' : 'Start with Brok'];
  if (count > 3)
    return [
      `${NUMBERS[count] ?? count} Bots could help. I will suggest the three that fit best.`,
      'Meet them',
    ];
  if (count)
    return [
      `${NUMBERS[count]} ${count === 1 ? 'Bot' : 'Bots'} could take some of this.`,
      count === 1 ? 'Meet it' : 'Meet them',
    ];
  if (isEnough) return ['Let me see who could help with that.', 'Find someone'];
  if (week.text.trim()) return ['I am not sure yet. What did you do too often last week?', 'Start with Brok'];
  return ['Or start with just me. You can add Bots any time.', 'Start with Brok'];
}
