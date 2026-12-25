import { z } from 'zod';
import { summarySchema, weekOfDaysSchema } from '@shared/day.ts';
import type { NotchDay } from '@shared/notch.ts';
import { sendTyped } from '../conversation/sendTyped.ts';
import { refreshNews } from '../news/refreshNews.ts';
import { openApp } from '../state/actions.ts';
import { notch } from '../state/NotchStore.ts';
import { ask, tell } from '../state/post.ts';
import { playCue } from '../voice/cues.ts';

const NUDGE_MS = 9000;
const FLASH_MS = 2500;
const HELP_ME_FOCUS =
  'I keep switching between things. Help me pick one thing to focus on for the next 25 minutes.';
const NUDGE_ANSWERS: Record<string, string> = {
  quiet_today: 'Leaving you to it',
  snooze: 'Checking in later',
};

const nudgesSeen = new Set<string>();
let summaryFor = '';

const summaryWithTime = summarySchema.extend({ at: z.number().nullish() });

function markSeen() {
  const date = notch.state.news.day?.date;
  if (date) notch.change({ dayClosed: date });
  void tell('/brok/day/seen');
}
export const closeDayEnd = markSeen;

export function openReport(view?: 'week') {
  if (notch.state.news.day?.summaryReady) markSeen();
  notch.change({ isWeekOpen: false });
  openApp({ page: 'day', view });
}
export async function openWeek() {
  notch.change({ week: await ask('/brok/day/week', {}, weekOfDaysSchema), isWeekOpen: true });
}
export const closeWeek = () => notch.change({ isWeekOpen: false });

export function talkAboutDay() {
  markSeen();
  notch.change({ isHovering: false });
  sendTyped("Let's talk about my day. Use my_day.");
}
async function setPause(paused: 'hour' | null, words: string) {
  await tell('/brok/day/pause', { paused });
  notch.flash(words, FLASH_MS);
  await refreshNews();
}
export const pauseDay = () => setPause('hour', 'Paused for an hour');
export const resumeDay = () => setPause(null, 'Tracking again');

export function answerNudge(id: string, action: string) {
  void tell('/brok/day/nudge', { id, action });
  notch.change({ nudge: null });
  if (action === 'focus') sendTyped(HELP_ME_FOCUS);
  else notch.flash(NUDGE_ANSWERS[action] ?? 'Nice', FLASH_MS);
}

export function takeDay(day?: NotchDay | null) {
  if (!day) return;
  const { nudge } = day;
  if (nudge && !nudgesSeen.has(nudge.id)) {
    nudgesSeen.add(nudge.id);
    notch.change({ nudge: { given: nudge, until: Date.now() + NUDGE_MS } });
    playCue('needs');
  }
  if (day.summaryReady && summaryFor !== day.date) void loadSummary(day.date);
}
async function loadSummary(date: string) {
  summaryFor = date;
  try {
    notch.change({ daySummary: await ask('/brok/day/summary', {}, summaryWithTime) });
  } catch {
    summaryFor = '';
  }
}
