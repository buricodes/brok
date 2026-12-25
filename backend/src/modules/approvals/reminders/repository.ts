import { db, save } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import type { Reminder, ReminderRow, OpenQuestion } from '../types.ts';
import type { Row } from '../../../types/data.ts';

const ONCE = 'once';
export const HOW = [ONCE, 'daily', 'never'];

export const botOf = (id: string) => db.agents[id];
export const rowsOf = (id: string) => db.transcripts[id] ?? [];
export const allChats = () => Object.entries(db.transcripts || {});

export function howOf(id: string) {
  const how = db.agents[id]?.askAgain;
  return how && HOW.includes(how) ? how : ONCE;
}
export function setHow(id: string, how: string) {
  const bot = db.agents[id]!;
  if (how === ONCE) delete bot.askAgain;
  else bot.askAgain = how;
}

export const openQuestions = () => (db.askAgain ??= {});
export const setOpen = (id: string, question: OpenQuestion) => {
  openQuestions()[id] = question;
};
export const close = (id: string) => {
  delete openQuestions()[id];
};
export const saveQuestions = () => save();

const today = () => new Date().toDateString();
export const remindersToday = () => (db.askAgainDay?.day === today() ? db.askAgainDay.n : 0);
export const countReminder = () => {
  db.askAgainDay = { day: today(), n: remindersToday() + 1 };
};

export const isReminder = (row: Row): row is ReminderRow => row.body.message?.type === 'ask-again';
export const openReminder = (id: string) =>
  rowsOf(id)
    .filter(isReminder)
    .findLast(row => row.body.message.again.status === 'ask');

export function changeReminder(id: string, row: ReminderRow, change: Partial<Reminder>) {
  const { message } = row.body;
  Transcript.update(id, row, { message: { ...message, again: { ...message.again, ...change } } });
}
