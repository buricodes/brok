import { db, now } from '../../../lib/store.ts';
import { isUsableTerm, read } from './dictionary.ts';
import { properNames, withoutCodeAndLinks } from './properNames.ts';

const MOST_TERMS = 90;
const FRESH_MS = 5 * 60_000;
const MESSAGES_PER_BOT = 150;
const ROWS_PER_MESSAGE = 5;
const THIS_CHAT_WEIGHT = 4;
const SAVED_WEIGHT = 6;
const LEAST_SCORE = 6;
const LOWERCASE_SHARE = 3;

const cache = new Map<string, { at: number; list: string[] }>();
export const forgetTerms = () => cache.clear();

class NameCounter {
  private readonly names = new Map<string, number>();
  private readonly lowercase = new Map<string, number>();

  count(text: unknown, weight: number) {
    const smallWords = withoutCodeAndLinks(text).match(/(?<![\p{L}@.])\p{Ll}[\p{L}\p{N}-]+/gu) || [];
    for (const word of smallWords) this.lowercase.set(word, (this.lowercase.get(word) || 0) + weight);
    for (const name of properNames(text)) this.names.set(name, (this.names.get(name) || 0) + weight);
  }

  private isMostlyAName(name: string, score: number) {
    const lowercase = name.toLowerCase();
    return name === lowercase || (this.lowercase.get(lowercase) || 0) < score / LOWERCASE_SHARE;
  }

  ranked() {
    return [...this.names]
      .filter(([name, score]) => score >= LEAST_SCORE && this.isMostlyAName(name, score))
      .sort((a, b) => b[1] - a[1])
      .map(([name]) => name);
  }
}

function countChats(counter: NameCounter, agentId: string) {
  for (const [id, rows] of Object.entries(db.transcripts)) {
    const messages = rows
      .slice(-MESSAGES_PER_BOT * ROWS_PER_MESSAGE)
      .filter(row => row.kind === 'message' && row.body.content)
      .slice(-MESSAGES_PER_BOT);
    const weight = id === agentId ? THIS_CHAT_WEIGHT : 1;
    for (const message of messages) counter.count(message.body.content, weight);
  }
}

function namesInUse(agentId: string) {
  const counter = new NameCounter();
  for (const memory of db.memories ?? [])
    if (memory.status !== 'proposed') counter.count(memory.text, SAVED_WEIGHT);
  for (const agent of Object.values(db.agents)) {
    counter.count(agent.persona, SAVED_WEIGHT);
    counter.count(agent.handover?.text, agent.id === agentId ? SAVED_WEIGHT : 1);
  }
  countChats(counter, agentId);
  return counter.ranked();
}

function onceEach(terms: string[]) {
  const seen = new Set<string>();
  return terms
    .map(term => String(term || '').trim())
    .filter(term => {
      const lowercase = term.toLowerCase();
      if (!isUsableTerm(term) || seen.has(lowercase)) return false;
      seen.add(lowercase);
      return true;
    });
}

export function terms(agentId = '') {
  const cached = cache.get(agentId);
  if (cached && now() - cached.at < FRESH_MS) return cached.list;
  const ranked = namesInUse(agentId);
  const { words, learned } = read();
  const botNames = Object.values(db.agents).map(agent => agent.name);
  const list = onceEach([...words, ...learned, ...botNames, ...ranked]).slice(0, MOST_TERMS);
  cache.set(agentId, { at: now(), list });
  return list;
}
