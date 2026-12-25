import { now } from '../../../lib/store.ts';
import { Attention } from '../../approvals/index.ts';
import { haiku, jsonIn } from '../../memory/index.ts';
import * as Inbox from '../index.ts';
import { lastBriefAt, mainBotId, noteBriefDay, noteBriefMade, saveDaily } from './repository.ts';
import type { Brief, BriefPick, InboxItem } from '../types.ts';

interface Answer {
  intro?: string;
  picks?: { n?: number | string; why?: string }[];
}

const LOOK_BACK_MS = 36 * 3600_000;
const MOST_CONSIDERED = 120;
const MOST_PICKS = 5;
const PICKS_WITHOUT_MODEL = 4;
const TITLE = 'Your daily brief';
const SYSTEM = [
  "You are Brok, the user's team lead, writing their daily brief from the updates their Bots left in the Feed.",
  'Pick the 3 to 5 items most worth their time today: things they can act on, strong opportunities, or real news for their work. Skip repeats and filler.',
  'For each pick give one short reason in plain words, addressed to the user. Then one warm intro sentence that says what kind of day it was.',
  'UK English. Never use dashes. Reply with JSON only: {"intro": "...", "picks": [{"n": number, "why": "..."}]}',
].join(' ');
let isBusy = false;

const oneLine = (text: string, length: number) =>
  String(text || '')
    .replace(/\s+/g, ' ')
    .slice(0, length);
const lineOf = ({ botName, title, message }: InboxItem) =>
  `${botName}: ${oneLine(title, 120)} | ${oneLine(message, 240)}`;

function newestFirst(list: InboxItem[]): Brief {
  const sorted = [...list].sort((one, other) => (other.count || 1) - (one.count || 1) || other.at - one.at);
  return {
    intro: `${list.length} updates came in since the last brief. The newest ones:`,
    picks: sorted.slice(0, PICKS_WITHOUT_MODEL).map(item => ({ item, why: '' })),
  };
}

async function choose(list: InboxItem[]): Promise<Brief> {
  const taste = Inbox.tasteNote();
  const system = taste ? `${SYSTEM}\n\nWhat the user has told you about their taste:\n${taste}` : SYSTEM;
  const lines = list.map((item, number) => `${number}| ${lineOf(item)}`);
  const { intro, picks } = jsonIn(await haiku(system, lines.join('\n'))) as Answer;
  const chosen = (picks || [])
    .map(({ n, why }) => ({ item: list[Number(n)], why: String(why || '').trim() }))
    .filter((pick): pick is BriefPick => !!pick.item)
    .slice(0, MOST_PICKS);
  if (!chosen.length) throw new Error('no picks');
  return { intro: String(intro || '').trim(), picks: chosen };
}

const pickLine = ({ item, why }: BriefPick) =>
  `- **${item.title || item.message.slice(0, 80)}** (${item.botName})${why ? `: ${why}` : ''}`;

function messageOf({ intro, picks }: Brief, considered: number) {
  const rest = considered - picks.length;
  const more = `${rest} more ${rest === 1 ? 'update is' : 'updates are'} in your Feed.`;
  return [intro, '', ...picks.map(pickLine), '', rest > 0 ? more : ''].join('\n').trim();
}

function tell(brief: Brief, list: InboxItem[]) {
  const { id } = Inbox.add({
    botId: mainBotId(),
    section: 'done',
    title: TITLE,
    message: messageOf(brief, list.length),
    level: 'attention',
    feed: false,
  });
  Inbox.markBriefed(list);
  noteBriefMade();
  Attention.pushAlert({
    botId: mainBotId(),
    botName: 'Brok',
    title: TITLE,
    message: brief.intro || `${brief.picks.length} things worth your time today.`,
    kind: 'info',
    level: 'attention',
  });
  return id;
}

async function makeBrief() {
  const since = Math.max(lastBriefAt(), now() - LOOK_BACK_MS);
  const list = Inbox.freshFeed(since).slice(0, MOST_CONSIDERED);
  noteBriefDay();
  if (!list.length) {
    saveDaily();
    return { ok: false, reason: 'empty' };
  }
  const brief = await choose(list).catch(() => newestFirst(list));
  const id = tell(brief, list);
  return { ok: true, id, picks: brief.picks.length, considered: list.length };
}

export async function make() {
  if (isBusy) return { ok: false, reason: 'busy' };
  isBusy = true;
  try {
    return await makeBrief();
  } finally {
    isBusy = false;
  }
}
