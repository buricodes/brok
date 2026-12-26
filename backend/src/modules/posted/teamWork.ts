import type { PartKind, TeamPart, TeamWork } from '../../../../shared/postedCards.ts';
import { db } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import { everyBot } from '../bots/index.ts';
import { linkIn, short } from '../handy/index.ts';
import { openCard } from './rows.ts';

const KINDS: PartKind[] = ['place', 'words', 'sum', 'other'];
const MOST_PARTS = 4;
const MOST_PEOPLE = 30;
const LONGEST_LINE = 80;
const LONGEST_WORDS = 1500;

interface GivenPart {
  bot?: unknown;
  kind?: unknown;
  job?: unknown;
}
export interface GivenWork {
  title?: unknown;
  parts?: GivenPart[];
  limit?: unknown;
  currency?: unknown;
  button?: { label?: unknown; words?: unknown };
}
export interface PartNews {
  part?: unknown;
  doing?: unknown;
  done?: unknown;
  title?: unknown;
  picture?: unknown;
  words?: unknown;
  people?: unknown;
  amount?: unknown;
}
interface OpenWork {
  agentId: string;
  id: string;
}

const isUnfinished = ({ parts }: TeamWork) => parts.some(({ isDone, bot }) => !isDone && !!db.agents[bot]);
const isWorkedOn = ({ parts }: TeamWork) => parts.some(({ isDone, isWorking }) => isWorking && !isDone);

function findUnfinished(): OpenWork[] {
  return Object.entries(db.transcripts).flatMap(([agentId, rows]) =>
    rows.flatMap(({ entryId, body }) => {
      const team = body.message?.team;
      return team && !team.isAsked && isUnfinished(team) ? [{ agentId, id: entryId }] : [];
    }),
  );
}
let open = findUnfinished();

function workOf({ agentId, id }: OpenWork) {
  try {
    return openCard(agentId, id, 'team');
  } catch {
    return null;
  }
}

function botCalled(given: unknown) {
  const wanted = short(given, LONGEST_LINE).toLowerCase();
  const bot = everyBot().find(({ id, name }) => id === given || name.toLowerCase() === wanted);
  if (!bot) throw new Error(`No Bot called ${short(given, LONGEST_LINE)}. Use list_bots.`);
  return bot;
}

function partFrom({ bot, kind, job }: GivenPart): TeamPart {
  const { id } = botCalled(bot);
  const words = short(job, LONGEST_LINE);
  if (!words) throw new Error('Say for every part what the Bot does.');
  const known = KINDS.find(each => each === kind) ?? 'other';
  return {
    bot: id,
    kind: known,
    job: words,
    doing: '',
    isWorking: false,
    isDone: false,
  };
}

function wholeText(given: unknown) {
  const text = String(given ?? '').trim();
  if (text.length > LONGEST_WORDS)
    throw new Error(
      `The text is ${text.length} characters, at most ${LONGEST_WORDS} fit on the plan. Write it shorter.`,
    );
  return text;
}

const amountIn = (given: unknown) => {
  const amount = Number(given);
  return given !== undefined && given !== null && Number.isFinite(amount) && amount >= 0 ? amount : undefined;
};

function currencyIn(given: unknown) {
  const code = short(given, 3).toUpperCase();
  return /^[A-Z]{3}$/.test(code) ? code : undefined;
}

export function showTeamWork(agentId: string, given: GivenWork) {
  if (!Array.isArray(given.parts) || given.parts.length < 2 || given.parts.length > MOST_PARTS)
    throw new Error(`Give 2 to ${MOST_PARTS} parts, one for each Bot that helps.`);
  const parts = given.parts.map(partFrom);
  const limit = amountIn(given.limit);
  const currency = currencyIn(given.currency);
  const label = short(given.button?.label, LONGEST_LINE);
  const words = wholeText(given.button?.words);
  const team: TeamWork = {
    title: short(given.title, LONGEST_LINE) || 'The plan',
    parts,
    ...(limit && { limit }),
    ...(currency && { currency }),
    ...(label && words && { button: { label, words } }),
  };
  const row = Transcript.append(agentId, { kind: 'send-message', message: { type: 'team-card', team } });
  open.push({ agentId, id: row.entryId });
  return 'The plan is in this chat and fills in by itself. Now give each Bot its part with message_bot, and tell it to keep its part up to date with update_team_work and to finish it with done. Do not repeat their progress here.';
}

function ownPart({ parts }: TeamWork, agentId: string, given: unknown) {
  const wanted = Number(given);
  if (given !== undefined && parts[wanted - 1]?.bot === agentId) return wanted - 1;
  const unfinished = parts.findIndex(({ bot, isDone }) => bot === agentId && !isDone);
  return unfinished >= 0 ? unfinished : parts.findIndex(({ bot }) => bot === agentId);
}

function newsIn(given: PartNews): Partial<TeamPart> {
  const doing = short(given.doing, LONGEST_LINE);
  const title = short(given.title, LONGEST_LINE);
  const words = wholeText(given.words);
  const picture = linkIn(given.picture);
  const amount = amountIn(given.amount);
  const people = Array.isArray(given.people)
    ? given.people.flatMap(name => short(name, LONGEST_LINE) || []).slice(0, MOST_PEOPLE)
    : [];
  return {
    ...(doing && { doing }),
    ...(title && { title }),
    ...(words && { words }),
    ...(picture && { picture }),
    ...(amount !== undefined && { amount }),
    ...(people.length && { people }),
    ...(typeof given.done === 'boolean' && { isDone: given.done }),
  };
}

export function updateTeamWork(agentId: string, given: PartNews) {
  const works = open.map(workOf).filter(work => work !== null);
  const work = works.findLast(
    ({ card }) => isUnfinished(card) && card.parts.some(({ bot }) => bot === agentId),
  );
  if (!work) return 'You have no part in an open plan. Report to the Bot that asked you with message_bot.';
  const place = ownPart(work.card, agentId, given.part);
  const parts = work.card.parts.map((part, at) =>
    at === place ? { ...part, isWorking: true, ...newsIn(given) } : part,
  );
  work.change({ parts });
  return parts[place]?.isDone
    ? 'Your part is marked as done. Tell the Bot that asked you with message_bot, in one line.'
    : 'Shown to the user.';
}

export function markWorking(botId: string, isWorking: boolean) {
  const theirs = open
    .map(workOf)
    .filter(work => !!work?.card.parts.some(({ bot, isDone }) => bot === botId && !isDone));
  for (const work of isWorking ? theirs.slice(-1) : theirs)
    work?.change({
      parts: work.card.parts.map(part =>
        part.bot === botId && !part.isDone ? { ...part, isWorking } : part,
      ),
    });
  open = open.filter(place => {
    const work = workOf(place);
    return !!work && !work.card.isAsked && isUnfinished(work.card);
  });
}

export function askTeamWork(agentId: string, id: string) {
  const { card, change } = openCard(agentId, id, 'team');
  if (card.isAsked) throw new Error('You already pressed this.');
  if (!card.button || isWorkedOn(card) || !card.parts.some(({ isDone }) => isDone))
    throw new Error('Not everything is ready yet.');
  change({ isAsked: true });
}

export function restAfterRestart() {
  for (const { bot } of open.flatMap(place => workOf(place)?.card.parts ?? []))
    if (!Transcript.isLive(bot)) markWorking(bot, false);
}
