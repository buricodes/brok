import { mascotGet } from '../../../lib/notchLink.ts';
import type { Snapshot } from '../types.ts';

const MINUTES_FROM_SECONDS = 90;
const HOURS_FROM_SECONDS = 5400;

export async function snapshot({
  text = false,
  max = 60000,
  timeoutMs = 8000,
  pid = 0,
  mine = false,
} = {}): Promise<Snapshot> {
  const ofApp = `${pid ? `&pid=${pid}` : ''}${mine ? '&mine=1' : ''}`;
  const response = await mascotGet(`/focus?text=${text ? 1 : 0}&max=${max}${ofApp}`, { timeoutMs });
  return response.json();
}

export function ago(at: number) {
  const seconds = Math.round((Date.now() - at) / 1000);
  if (seconds < MINUTES_FROM_SECONDS) return `${seconds} seconds ago`;
  if (seconds < HOURS_FROM_SECONDS) return `${Math.round(seconds / 60)} minutes ago`;
  return `${Math.round(seconds / 3600)} hours ago`;
}
