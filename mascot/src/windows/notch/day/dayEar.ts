import type { NotchDay } from '@shared/notch.ts';
import { lengthOf } from './dayTimes.ts';

const LEAST_ACTIVE = 15;

export type DayEarKind = 'focus' | 'paused' | 'ready';

export function dayEar(day?: NotchDay | null): { kind: DayEarKind; width: number } | null {
  if (!day?.on) return null;
  if (day.paused) return { kind: 'paused', width: 58 };
  if (day.summaryReady) return { kind: 'ready', width: 66 };
  if (!day.focus && day.active < LEAST_ACTIVE) return null;
  return { kind: 'focus', width: 20 + lengthOf(day.focus).length * 6.4 };
}
