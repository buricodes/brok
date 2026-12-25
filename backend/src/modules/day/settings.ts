import { calendarProblem, forgetCalendar, refreshCalendar } from './calendar.ts';
import { isCategory } from './categories.ts';
import { memory, save } from './repository.ts';
import { forgetAllSegments } from './segments.ts';
import { DAY_STARTS_HOUR, HOUR_MS } from './time.ts';
import type { NewSettings, Pause } from './types.ts';

const USUAL_GOAL_MINUTES = 240;
const USUAL_NUDGE_AFTER_MINUTES = 50;
const MOST_NEVER = 100;
const MOST_NUDGE_ONLY = 40;

const between = (least: number, most: number, value: number) => Math.max(least, Math.min(most, value));
const uniqueNames = (names: unknown[], most: number) =>
  [...new Set(names.map(String).filter(Boolean))].slice(0, most);

export function isPaused() {
  const { paused } = memory();
  return !!paused && (!paused.until || paused.until > Date.now());
}

export const settings = () => {
  const day = memory();
  return {
    paused: isPaused() ? day.paused : null,
    never: day.never,
    mine: day.mine,
    goal: day.goal,
    nudgeAfter: day.nudgeAfter,
    nudgesOff: !!day.nudgesOff,
    nudgeOnly: day.nudgeOnly || [],
    switchNudgeOff: !!day.switchNudgeOff,
    calendar: !!day.calendar,
    calendarError: calendarProblem(),
    videoTitles: !!day.videoTitles,
    displays: Object.values(day.displays),
  };
};

export function setCategory(name: unknown, category: unknown) {
  if (!isCategory(category)) throw new Error('Unknown category');
  memory().mine[String(name)] = category;
  save();
  forgetAllSegments();
}

const nextMorning = () => {
  const morning = new Date();
  morning.setDate(morning.getDate() + 1);
  return morning.setHours(DAY_STARTS_HOUR, 0, 0, 0);
};

function pauseFor(length: unknown): Pause | null {
  if (!length) return null;
  if (length === 'hour') return { until: Date.now() + HOUR_MS };
  if (length === 'tomorrow') return { until: nextMorning() };
  return { until: null };
}

export function setPaused(length: unknown): Pause | null {
  const paused = pauseFor(length);
  memory().paused = paused;
  save();
  return paused;
}

export function setNever(names: unknown[] | undefined) {
  const never = uniqueNames(names || [], MOST_NEVER);
  memory().never = never;
  save();
  forgetAllSegments();
  return never;
}

function setCalendar(isOn: boolean) {
  memory().calendar = isOn;
  forgetCalendar();
  if (isOn) refreshCalendar({ now: true }).catch(() => {});
}

export function setSettings(changes: NewSettings = {}) {
  const day = memory();
  if (changes.nudgeAfter !== undefined)
    day.nudgeAfter = between(15, 240, Number(changes.nudgeAfter) || USUAL_NUDGE_AFTER_MINUTES);
  if (changes.nudgesOff !== undefined) day.nudgesOff = !!changes.nudgesOff;
  if (changes.goal !== undefined)
    day.goal = between(30, 720, Math.round(Number(changes.goal) || USUAL_GOAL_MINUTES));
  if (Array.isArray(changes.nudgeOnly)) day.nudgeOnly = uniqueNames(changes.nudgeOnly, MOST_NUDGE_ONLY);
  if (changes.switchNudgeOff !== undefined) day.switchNudgeOff = !!changes.switchNudgeOff;
  if (changes.videoTitles !== undefined) {
    day.videoTitles = !!changes.videoTitles;
    forgetAllSegments();
  }
  if (changes.calendar !== undefined) setCalendar(!!changes.calendar);
  save();
  return settings();
}
