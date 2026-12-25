import { now } from '../../../lib/store.ts';
import { cleanCard, putCard } from '../../mac/index.ts';
import { confirmed, haiku, jsonIn } from '../../memory/index.ts';
import * as Inbox from '../index.ts';
import { activeRoutines, chatRows, hadIdeasToday, mainBotId, noteIdeasDay } from './repository.ts';
import type { Row } from '../../../types/data.ts';
import type { Idea } from '../types.ts';

const IDEA_HOUR = 8;
const DAY_MS = 86_400_000;
const LEAST_ASKS = 3;
const MOST_ASKS = 40;
const MOST_MEMORIES = 40;
const MOST_NEWS = 30;
const IDEAS = 3;
const SYSTEM = [
  "You are Brok, the user's assistant on their Mac, with a team of Bots that can browse, research, write, and use the Mac.",
  'Suggest exactly 3 jobs you could do for them today, each something they would likely be glad to hand over, grounded in what they asked and care about. No generic advice, nothing already scheduled, nothing that sends, buys or deletes on its own.',
  'For each give a title of at most 8 words, and "ask": the exact request as the user would say it to you, in first person, one or two sentences.',
  'UK English. Never use dashes. Reply with JSON only: {"ideas": [{"title": "...", "ask": "..."}]}',
].join(' ');
let isBusy = false;

const oneLine = (text: unknown, length: number) =>
  String(text || '')
    .replace(/^\[voice\]\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, length);

const isRecentAsk = ({ kind, body }: Row) =>
  kind === 'message' && body?.role === 'user' && !body.fromAgent && body.timestampMs > now() - 7 * DAY_MS;

const recentAsks = () =>
  chatRows()
    .filter(isRecentAsk)
    .sort((one, other) => one.body.timestampMs - other.body.timestampMs)
    .map(({ body }) => oneLine(body.content, 200))
    .filter(Boolean)
    .slice(-MOST_ASKS);

function whatBrokKnows() {
  const memories = confirmed()
    .slice(-MOST_MEMORIES)
    .map(({ text }) => oneLine(text, 160));
  const routines = activeRoutines().map(({ name, prompt }) => oneLine(name || prompt, 80));
  const news = Inbox.freshFeed(now() - 2 * DAY_MS)
    .slice(0, MOST_NEWS)
    .map(({ botName, title, message }) => `${botName}: ${oneLine(title || message, 140)}`);
  return [
    `What the user asked their assistant this week:\n${recentAsks().join('\n') || '(nothing yet)'}`,
    `What the assistant remembers about them:\n${memories.join('\n') || '(nothing yet)'}`,
    `Already running on a schedule, so do not suggest these:\n${routines.join('\n') || '(none)'}`,
    `Fresh updates from their Bots:\n${news.join('\n') || '(none)'}`,
  ].join('\n\n');
}

async function suggest(): Promise<Idea[]> {
  const { ideas } = jsonIn(await haiku(SYSTEM, whatBrokKnows())) as { ideas?: Partial<Idea>[] };
  return (ideas || [])
    .map(({ title, ask }) => ({ title: oneLine(title, 70), ask: oneLine(ask, 400) }))
    .filter(({ title, ask }) => title && ask)
    .slice(0, IDEAS);
}

const showCard = (ideas: Idea[]) =>
  putCard(
    cleanCard({
      title: 'Three things I could do today',
      items: ideas.map(({ title, ask }) => ({ text: title, do: { label: 'Do it', send: ask } })),
    }),
  ).catch(() => {});

async function makeIdeas(isShown: boolean) {
  noteIdeasDay();
  const ideas = await suggest();
  if (!ideas.length) return { ok: false, reason: 'empty' };
  Inbox.add({
    botId: mainBotId(),
    section: 'done',
    title: 'Ideas for today',
    message: ideas.map(({ title, ask }) => `- **${title}**: ${ask}`).join('\n'),
    level: 'info',
    feed: true,
  });
  if (isShown) await showCard(ideas);
  return { ok: true, ideas };
}

export async function make({ show = true } = {}) {
  if (isBusy) return { ok: false, reason: 'busy' };
  isBusy = true;
  try {
    return await makeIdeas(show);
  } finally {
    isBusy = false;
  }
}

export const due = () =>
  new Date().getHours() >= IDEA_HOUR && !hadIdeasToday() && recentAsks().length >= LEAST_ASKS;

export const maybe = () => {
  if (due()) make().catch(() => {});
};
