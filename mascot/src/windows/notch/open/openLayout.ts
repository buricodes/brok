import { hasDay } from '../day/dayTimes.ts';
import type { NotchState } from '../state/types.ts';

export type OpenLayout = 'busy' | 'day' | 'quiet' | 'reading';

const WIDTHS: Record<OpenLayout, number> = { busy: 800, day: 860, reading: 760, quiet: 540 };

export function openLayout({ news, pending }: NotchState): OpenLayout {
  if (news.working.length || pending.length) return 'busy';
  if (hasDay(news.day)) return 'day';
  return news.ready.length ? 'reading' : 'quiet';
}
export const openWidth = (state: NotchState) => WIDTHS[openLayout(state)];
