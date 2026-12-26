import { now } from '../../../lib/store.ts';
import * as Live from '../live/index.ts';
import type { LiveMeeting } from '../types.ts';
import { answerTo } from './answer.ts';
import type { CallTab } from './callTab.ts';
import { CONTROLS, isOver, refusalIn } from './callWords.ts';
import { openChat, type Chat } from './chat.ts';
import { wait } from './goIn.ts';
import type { Visit } from './types.ts';
import { changeVisit } from './visitNow.ts';

const LOOK_MS = Number(process.env.BROK_JOIN_LOOK) || 1500;
const GREET_ANYWAY_MS = 2 * 60_000;
const QUIET_AFTER_END_MS = 3 * 60_000;
const QUIET_MS = 15 * 60_000;
const LOOKS_GONE = 6;
const MOST_ANSWERS = 30;

interface Names {
  bot: string;
  owner: string;
}
interface Sitting {
  visit: Visit;
  live: LiveMeeting;
  tab: CallTab;
  chat: Chat;
  names: Names;
  answers: number;
  readTo: number;
  hasGreeted: boolean;
}

const greeting = ({ say, seat }: Visit, { bot, owner }: Names) =>
  [
    `Hello, I am ${bot}, an assistant. I write notes for ${owner}.`,
    say && seat === 'away' ? `${owner} asked me to say: ${say}` : '',
  ]
    .filter(Boolean)
    .join(' ');

async function greet(sitting: Sitting) {
  const { visit, live, chat, names, tab } = sitting;
  const isSomeoneThere = live.segments.length > 0;
  if (sitting.hasGreeted || (!isSomeoneThere && now() - live.meeting.at < GREET_ANYWAY_MS)) return;
  sitting.hasGreeted = true;
  if (!(await chat.send(greeting(visit, names)))) {
    await tab.press(CONTROLS.chat);
    sitting.hasGreeted = await chat.send(greeting(visit, names));
    if (!sitting.hasGreeted) changeVisit({ why: 'The chat of this call is closed, so Brok can only listen' });
    sitting.hasGreeted = true;
  }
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
  const isCalled = new RegExp(`(^|[^\\p{L}])${names.bot.replace(/\W/g, '\\$&')}([^\\p{L}]|$)`, 'iu').test(
    words,
  );
  if (!isCalled || !visit.mayAnswer || sitting.answers >= MOST_ANSWERS) return;
  sitting.answers++;
  changeVisit({ state: 'answering' });
  try {
    const reply = await answerTo(words, visit, live, names.bot, names.owner);
    if (reply && visit.mayAnswer && !visit.isLeaving && (await chat.send(reply)))
      Live.noteWritten(live, names.bot, reply);
  } finally {
    changeVisit({ state: 'in' });
  }
}

function isQuiet({ visit, live }: Sitting) {
  const quietFor = now() - live.heardAt;
  return quietFor > (now() > visit.end ? QUIET_AFTER_END_MS : QUIET_MS);
}

export async function sitIn(tab: CallTab, visit: Visit, live: LiveMeeting, names: Names, hold: () => void) {
  const sitting: Sitting = {
    ...{ visit, live, tab, names, chat: openChat(tab) },
    ...{ answers: 0, readTo: 0, hasGreeted: false },
  };
  let looksGone = 0;
  while (!visit.isLeaving && Live.current() === live && !live.stopping) {
    await wait(LOOK_MS);
    hold();
    const words = await tab.words().catch(() => '');
    if (isOver(words) || refusalIn(words) || isQuiet(sitting)) return;
    looksGone = (await tab.has(CONTROLS.leave).catch(() => false)) ? 0 : looksGone + 1;
    if (looksGone >= LOOKS_GONE) return;
    if (live.paused) continue;
    try {
      await greet(sitting);
      await answer(sitting, await newWords(sitting));
    } catch {}
  }
}
