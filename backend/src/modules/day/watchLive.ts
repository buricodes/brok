import { isFocus, isMeetingApp } from './categories.ts';
import { LONGEST_BREAK_MINUTES, LONGEST_GAP_MINUTES } from './focus.ts';
import { nudge, SNOOZE_MINUTES } from './nudges.ts';
import { memory } from './repository.ts';
import { momentOf } from './segments.ts';
import { durationText, MINUTE_MS } from './time.ts';
import type { Live, Moment, StoredRow } from './types.ts';
import { twoDigits } from '../../lib/twoDigits.ts';

const PRAISED_FOCUS_MINUTES = 90;
const SWITCH_WINDOW_MS = 15 * MINUTE_MS;
const SWITCH_LIMIT = 40;
const ASK_ABOUT_SWITCHING_AGAIN_MS = 45 * MINUTE_MS;
const MEETING_LASTS_MS = 10 * MINUTE_MS;
const SWITCHING = '__switch';

let current: Live | null = null;
export const startAgain = () => {
  current = null;
};

const isLeisure = ({ cat }: Moment) => cat === 'watch' || cat === 'social';
const isInMeeting = ({ meetingAt }: Live, now: number) => !!meetingAt && now - meetingAt < MEETING_LASTS_MS;

function praiseFocus(minutes: number) {
  nudge({
    kind: 'focus',
    app: null,
    title: `That was ${durationText(minutes)} of focus.`,
    sub: 'A good moment to stand up for a minute?',
    actions: [
      { label: 'Take 5 minutes', do: 'ok' },
      { label: 'Keep going', do: 'ok' },
    ],
  });
}

function offerOneThing(switches: number) {
  nudge({
    kind: 'switch',
    app: SWITCHING,
    title: `Lots of back and forth: ${switches} switches in 15 minutes.`,
    sub: 'Want to pick one thing for the next 25 minutes together?',
    actions: [
      { label: 'Pick one thing', do: 'focus' },
      { label: 'Leave me to it', do: 'quiet_today' },
    ],
  });
}

function askAboutWatching(app: string, minutes: number, askAgainAt: Date) {
  const clock = `${twoDigits(askAgainAt.getHours())}:${twoDigits(askAgainAt.getMinutes())}`;
  nudge({
    kind: 'watch',
    app,
    after: Math.round(minutes),
    title: `You have been on ${app} for ${durationText(minutes)}.`,
    sub: 'All good. Want me to check in again in 20 minutes, or leave you to it?',
    actions: [
      { label: `Check in at ${clock}`, do: 'snooze', min: SNOOZE_MINUTES },
      { label: 'Leave me to it', do: 'quiet_today' },
    ],
  });
}

function followLeisure(live: Live, moment: Moment, now: number) {
  if (moment.app && isLeisure(moment)) {
    if (live.app === moment.app) return;
    live.app = moment.app;
    live.since = now;
  } else if (moment.cat !== 'away') live.app = null;
}

function followFocus(live: Live, moment: Moment, now: number) {
  if (isFocus(moment.cat)) {
    if (!live.focusSince) live.focusSince = now;
    live.focusLast = now;
    return;
  }
  if (!live.focusSince || now - live.focusLast <= LONGEST_BREAK_MINUTES * MINUTE_MS) return;
  const minutes = (live.focusLast - live.focusSince) / MINUTE_MS;
  if (minutes >= PRAISED_FOCUS_MINUTES) praiseFocus(minutes);
  live.focusSince = null;
}

function followSwitches(live: Live, { app }: Moment, now: number) {
  const switches = live.switches || [];
  if (app && isMeetingApp(app)) live.meetingAt = now;
  if (app && app !== live.front) {
    live.front = app;
    switches.push(now);
  }
  live.switches = switches.filter(time => now - time <= SWITCH_WINDOW_MS);
}

function checkSwitches(live: Live, now: number) {
  const { quiet, switchNudgeOff } = memory();
  const count = live.switches?.length || 0;
  if (count < SWITCH_LIMIT || switchNudgeOff || quiet[SWITCHING]! > now || isInMeeting(live, now)) return;
  offerOneThing(count);
  quiet[SWITCHING] = now + ASK_ABOUT_SWITCHING_AGAIN_MS;
  live.switches = [];
}

function checkWatching(live: Live, now: number) {
  const { nudgeAfter, nudgeOnly, quiet } = memory();
  const { app } = live;
  if (!app || (nudgeOnly?.length && !nudgeOnly.includes(app))) return;
  const minutes = (now - live.since) / MINUTE_MS;
  if (!(minutes >= nudgeAfter) || quiet[app]! > now || isInMeeting(live, now)) return;
  const askAgainAt = now + SNOOZE_MINUTES * MINUTE_MS;
  askAboutWatching(app, minutes, new Date(askAgainAt));
  quiet[app] = askAgainAt;
}

const startedAt = (now: number): Live => ({
  app: null,
  since: now,
  lastAt: now,
  focusSince: null,
  focusLast: now,
});

export function watchLive(row: StoredRow) {
  const moment = momentOf(row);
  const now = row.t;
  if (!current || now - current.lastAt > LONGEST_GAP_MINUTES * MINUTE_MS) current = startedAt(now);
  const live = current;
  live.lastAt = now;
  followLeisure(live, moment, now);
  followFocus(live, moment, now);
  followSwitches(live, moment, now);
  checkSwitches(live, now);
  checkWatching(live, now);
}
