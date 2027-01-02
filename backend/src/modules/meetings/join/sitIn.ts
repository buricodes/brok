import { now } from '../../../lib/store.ts';
import * as Live from '../live/index.ts';
import type { LiveMeeting } from '../types.ts';
import { answerTo } from './answer.ts';
import type { CallTab } from './callTab.ts';
import { CONTROLS, isOver, refusalIn } from './callWords.ts';
import { openChat, type Chat } from './chat.ts';
import type { Visit } from './types.ts';
import { changeVisit, visitNow } from './visitNow.ts';
import { wait } from '../../../lib/wait.ts';

const LOOK_MS = Number(process.env.BROK_JOIN_LOOK) || 1500;
const GREET_ANYWAY_MS = 2 * 60_000;
const QUIET_AFTER_END_MS = 3 * 60_000;
const QUIET_MS = 15 * 60_000;
const LOOKS_GONE = 6;
const LEAVE_LOOK_MS = 250;
const MOST_ANSWERS = 30;
const MOST_GREETINGS = 5;
const DEAF_AFTER_END_MS = 30 * 60_000;

interface Names {
  bot: string;
  owner: string;
}
interface Sitting {
  visit: Visit;
  live: LiveMeeting;
  chat: Chat;
  names: Names;
  answers: number;
  readTo: number;
  hasGreeted: boolean;
  greetings: number;
  deafUntil: number;
}

const greeting = ({ say, seat }: Visit, { bot, owner }: Names) =>
  [
    `Hello, I am ${bot}, an assistant. I write notes for ${owner}.`,
    say && seat === 'away' ? `${owner} asked me to say: ${say}` : '',
  ]
    .filter(Boolean)
    .join(' ');

async function greet(sitting: Sitting) {
  const { visit, live, chat, names } = sitting;
  const isSomeoneThere = live.segments.length > 0;
  if (sitting.hasGreeted || (!isSomeoneThere && now() - live.meeting.at < GREET_ANYWAY_MS)) return;
  sitting.greetings++;
  sitting.hasGreeted = await chat.send(greeting(visit, names)).catch(() => false);
  if (sitting.hasGreeted || sitting.greetings < MOST_GREETINGS) return;
  sitting.hasGreeted = true;
  changeVisit({ why: 'The chat of this call is closed, so Brok can only listen' });
}

async function newWords(sitting: Sitting) {
  const { live, chat } = sitting;
  const written = await chat.news();
  for (const { from, text } of written) Live.noteWritten(live, from || 'Someone in the chat', text);
  const spoken = live.segments.slice(sitting.readTo).filter(({ from }) => !from);
  sitting.readTo = live.segments.length;
  return [...spoken.map(({ text }) => text), ...written.map(({ from, text }) => `${from}: ${text}`)].join(
    '\n',
  );
}

async function answer(sitting: Sitting, words: string) {
  const { visit, live, chat, names } = sitting;
  const isCalled = new RegExp(
    `(^|[^\\p{L}])${names.bot.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')}([^\\p{L}]|$)`,
    'iu',
  ).test(words);
  if (!isCalled || !visit.mayAnswer || sitting.answers >= MOST_ANSWERS) return;
  sitting.answers++;
  changeVisit({ state: 'answering' });
  try {
    const reply = await answerTo(words, visit, live, names.bot, names.owner);
    if (reply && visit.mayAnswer && !visit.isLeaving && (await chat.send(reply)))
      Live.noteWritten(live, names.bot, reply);
  } finally {
    if (!visit.isLeaving) changeVisit({ state: 'in' });
  }
}

function isQuiet(sitting: Sitting) {
  const { visit, live } = sitting;
  const isDeaf = live.paused || live.line?.readyState !== WebSocket.OPEN;
  if (isDeaf) sitting.deafUntil = now();
  if (isDeaf) return now() > visit.end + DEAF_AFTER_END_MS;
  const quietFor = now() - Math.max(live.heardAt, sitting.deafUntil);
  return quietFor > (now() > visit.end ? QUIET_AFTER_END_MS : QUIET_MS);
}

async function whetherOver(tab: CallTab) {
  const isInside = await tab.has(CONTROLS.leave).catch(() => null);
  if (isInside) return 'no';
  const words = await tab.words().catch(() => '');
  return isOver(words) || refusalIn(words) ? 'yes' : 'maybe';
}

async function untilLeaving(visit: Visit) {
  while (!visit.isLeaving && visitNow() === visit) await wait(LEAVE_LOOK_MS);
}

async function listenAndAnswer(sitting: Sitting) {
  if (sitting.live.paused) {
    await sitting.chat.news();
    sitting.readTo = sitting.live.segments.length;
    return;
  }
  await greet(sitting);
  await answer(sitting, await newWords(sitting));
}

export async function sitIn(tab: CallTab, visit: Visit, live: LiveMeeting, names: Names, hold: () => void) {
  const sitting: Sitting = {
    ...{ visit, live, names, chat: openChat(tab, `${names.bot}, for ${names.owner}`) },
    ...{ answers: 0, readTo: 0, hasGreeted: false, greetings: 0, deafUntil: 0 },
  };
  const leaving = untilLeaving(visit);
  let looksGone = 0;
  while (!visit.isLeaving && Live.current() === live && !live.stopping) {
    await wait(LOOK_MS);
    hold();
    const over = await whetherOver(tab);
    looksGone = over === 'no' ? 0 : looksGone + 1;
    if (over === 'yes' || looksGone >= LOOKS_GONE || isQuiet(sitting)) return;
    await Promise.race([listenAndAnswer(sitting).catch(() => {}), leaving]);
  }
}
