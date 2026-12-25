import type { Reminder, ReminderHabit } from '@shared/reminder.ts';

const HOUR = 3_600_000;
const DAY = 24;
const HOURS = ['', 'One hour', 'Two hours', 'Three hours', 'Four hours', 'Five hours', 'Six hours'];

export const HABITS: Record<ReminderHabit, { words: string; next: ReminderHabit }> = {
  once: { words: 'once, after a few hours', next: 'daily' },
  daily: { words: 'every day until you answer', next: 'never' },
  never: { words: 'never', next: 'once' },
};

export function timeLater(ms: number) {
  const hours = Math.round(ms / HOUR);
  if (hours < 1) return 'A little later';
  if (hours < DAY) return `${HOURS[hours] ?? `${hours} hours`} later`;
  if (hours < 2 * DAY) return 'The next day';
  return `${Math.round(hours / DAY)} days later`;
}

export function whatHappensNext({ yours, why, after, chose = -1 }: Reminder, botName: string) {
  const next = after?.[chose] || `${botName} carries on with it.`;
  return [yours && why, next].filter(Boolean).join(' ');
}
