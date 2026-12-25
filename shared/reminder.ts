export type ReminderHabit = 'once' | 'daily' | 'never';

export interface Reminder {
  status: 'ask' | 'going' | 'done' | 'left' | 'gone';
  title: string;
  text: string;
  options: { label: string; note?: string }[];
  pick: number;
  why?: string;
  after?: string[];
  asked: number;
  how: ReminderHabit;
  chose?: number;
  yours?: boolean;
}
