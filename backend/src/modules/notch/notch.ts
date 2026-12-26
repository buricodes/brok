import { db, now } from '../../lib/store.ts';
import * as Memory from '../memory/index.ts';
import * as Inbox from '../inbox/index.ts';
import { Attention } from '../approvals/index.ts';
import * as Routines from '../routines/index.ts';
import { Accounts } from '../accounts/index.ts';
import { DictationLanguage } from '../voice/index.ts';
import * as MacControl from '../mac/index.ts';
import * as Day from '../day/index.ts';
import * as Meetings from '../meetings/index.ts';
import * as Talks from '../talks/index.ts';
import { faceOf } from './face.ts';
import { workingBots } from './working.ts';

const DAY_FRESH_MS = 15_000;
const READY_SHOWN = 3;
const ROOM = 2;

interface ComingRoutine {
  at: number;
  name: string;
  botId: string;
}

let dayReadAt = 0;
let day: ReturnType<typeof Day.notchState> = null;

function readDay() {
  try {
    return Day.notchState();
  } catch {
    return null;
  }
}

function dayState() {
  if (Date.now() - dayReadAt > DAY_FRESH_MS) {
    dayReadAt = Date.now();
    day = readDay();
  }
  return day;
}

function nextRoutine() {
  let next: ComingRoutine | null = null;
  for (const routine of Object.values(db.routines || {})) {
    if (!routine.isEnabled || !db.agents[routine.agentId]) continue;
    const at = (Routines.nextRun as (schedule: string) => number | undefined)(routine.schedule);
    if (at && (!next || at < next.at)) next = { at, name: routine.name, botId: routine.agentId };
  }
  return next;
}

const readyItems = () =>
  Inbox.list()
    .filter(item => !item.read && !item.feed && (item.section === 'done' || item.section === 'heads'))
    .slice(0, READY_SHOWN)
    .map(item => ({
      id: item.id,
      botId: item.botId,
      botName: item.botName,
      title: item.title || item.message,
      message: item.message,
      at: item.at,
      read: !!item.read,
      section: item.section,
    }));

const everyFace = () =>
  Object.values(db.agents)
    .filter(agent => agent.kind !== ROOM)
    .map(faceOf);

export function state() {
  const time = now();
  const working = workingBots(time);
  const ready = readyItems();
  const { percent, out } = Accounts.menuStatus();
  return {
    now: time,
    main: db.settings.mainAgentId,
    bots: everyFace(),
    working,
    ready,
    unread: Inbox.unread(),
    pending: [...Attention.listPending(), ...Memory.pendingItems()],
    plan: { percent, out },
    next: nextRoutine(),
    language: DictationLanguage.current(),
    talk: Talks.notchState(),
    mac: MacControl.progress(),
    day: dayState(),
    meet: Meetings.notchState(),
  };
}
