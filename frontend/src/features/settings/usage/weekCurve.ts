import type { Week } from '@shared/usage.ts';
import { weekday } from './format.ts';
import { clockOf } from '@/lib/times.ts';

export const DAY = 86_400_000;
export const WEEK = 7 * DAY;
const HOUR = 3_600_000;
const RUNS_OUT_FROM = 100.05;

export interface StartedWeek {
  start: number;
  stepMs: number;
  resetAt: number;
  percent: number;
  bots: Week['bots'];
}
export interface Curve {
  points: { at: number; used: number }[];
  used: number;
  gone: number;
}

export function startedWeek({ weekly, start, stepMs, bots }: Week): StartedWeek | null {
  if (!weekly || !start || !stepMs) return null;
  return { start, stepMs, bots, percent: weekly.percent, resetAt: weekly.resetAt };
}

export function curveOf(week: StartedWeek, movedAway: Record<string, number>, now: number): Curve {
  const passed = Math.min(WEEK, now - week.start);
  const steps = Math.max(1, Math.ceil(passed / week.stepMs));
  const workIn = (step: number, moved: Record<string, number>) =>
    Object.entries(week.bots).reduce(
      (sum, [id, amounts]) => sum + (amounts[step] ?? 0) * (1 - (moved[id] ?? 0)),
      0,
    );
  let all = 0;
  for (let step = 0; step < steps; step++) all += workIn(step, {});
  let used = 0;
  const points = [{ at: 0, used }];
  for (let step = 0; step < steps; step++) {
    used += (all ? workIn(step, movedAway) / all : 1 / steps) * week.percent;
    points.push({ at: Math.min((step + 1) * week.stepMs, passed) / WEEK, used });
  }
  return { points, used, gone: passed / WEEK };
}

export function usedAt({ points }: Curve, at: number) {
  const next = Math.max(
    1,
    points.findIndex(point => point.at > at),
  );
  const before = points[next - 1];
  const after = points[next];
  if (!before || !after) return points.at(-1)?.used ?? 0;
  const part = Math.min(1, (at - before.at) / (after.at - before.at || 1));
  return before.used + (after.used - before.used) * part;
}

export function forecastOf(week: StartedWeek, { used, gone }: Curve) {
  const rate = used / gone;
  const runsOut = rate > RUNS_OUT_FROM;
  return { rate, runsOut, words: forecastWords(week, used, rate, runsOut) };
}

function forecastWords({ start, resetAt }: StartedWeek, used: number, rate: number, runsOut: boolean) {
  if (Math.round(used) >= 100)
    return `Your Bots are back ${weekday(resetAt, 'long')} at ${clockOf(resetAt)}.`;
  if (!runsOut) return `The week would end at ${Math.round(rate)}%, with room to spare.`;
  const emptyAt = start + (WEEK * 100) / rate;
  const hours = Math.round((resetAt - emptyAt) / HOUR);
  return `At this pace it runs out ${weekday(emptyAt, 'long')} around ${clockOf(emptyAt)}, about ${hours} ${hours === 1 ? 'hour' : 'hours'} before the week starts again.`;
}

export function dayMarks({ start, resetAt }: StartedWeek) {
  const midnight = new Date(start);
  midnight.setHours(24, 0, 0, 0);
  return Array.from({ length: 7 }, (_, day) => {
    const from = midnight.getTime() + day * DAY;
    const to = Math.min(from + DAY, resetAt);
    return { name: weekday(from), at: ((from + to) / 2 - start) / WEEK, isLong: to - from > DAY / 3 };
  }).filter(mark => mark.isLong);
}
