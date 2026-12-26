import { LONGEST_NEWS, type Learnt, type NewsItem } from '../../../../shared/postedCards.ts';
import { db, save } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import type { Agent } from '../../types/data.ts';
import { openCard } from './rows.ts';

const MOST_ITEMS = 6;
const MOST_SENTENCES = 2;
const LONGEST_HEADLINE = 120;
const LONGEST_SENTENCE = 280;
const USUAL_LENGTH = 2;
const MOST_LEARNT = 20;
const LENGTHS = ['Headlines only', 'Short', 'In between', 'Longer', 'Everything'];

interface GivenItem {
  headline?: unknown;
  more?: unknown;
}

const line = (given: unknown, longest: number) =>
  String(given ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, longest);

function itemFrom({ headline, more }: GivenItem): NewsItem[] {
  const words = line(headline, LONGEST_HEADLINE);
  if (!words) return [];
  const sentences = Array.isArray(more) ? more : [];
  return [
    {
      headline: words,
      more: sentences.flatMap(each => line(each, LONGEST_SENTENCE) || []).slice(0, MOST_SENTENCES),
    },
  ];
}

export function showNews(agentId: string, { items }: { items?: GivenItem[] }) {
  const news = (Array.isArray(items) ? items : []).slice(0, MOST_ITEMS).flatMap(itemFrom);
  if (!news.length) throw new Error('Give at least one item with a headline.');
  const { newsLength, learnt = [] } = db.agents[agentId] ?? {};
  Transcript.append(agentId, {
    kind: 'send-message',
    message: {
      type: 'news-card',
      news: { items: news, level: newsLength ?? USUAL_LENGTH, learnt, isSettled: newsLength !== undefined },
    },
  });
  return 'The news is in this chat, as long as the user likes it. Do not repeat it in a message.';
}

export function learn(agent: Agent, words: string) {
  agent.learnt = [...(agent.learnt ?? []), { at: Date.now(), words }].slice(-MOST_LEARNT);
}

function learntNow(agent: Agent, level: number): Learnt[] {
  if (agent.newsLength !== level) learn(agent, `News: ${LENGTHS[level]!.toLowerCase()}`);
  agent.newsLength = level;
  return agent.learnt ?? [];
}

export function keepNewsLength(agentId: string, id: string, level: number | null) {
  const { change } = openCard(agentId, id, 'news');
  const agent = db.agents[agentId];
  if (level === null || !agent) return void change({ isSettled: true });
  const learnt = learntNow(agent, level);
  save();
  change({ level, learnt, isSettled: true });
}

export const promptNote = ({ newsLength }: Agent) =>
  newsLength === undefined
    ? ''
    : `How long the user likes your news and reports: ${LENGTHS[newsLength]} (${newsLength} of ${LONGEST_NEWS}, where 0 is headlines only and ${LONGEST_NEWS} is everything). Keep to it unless they ask for more.`;
