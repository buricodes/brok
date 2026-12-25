import type { ReminderHabit } from '@shared/reminder.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';

export function useReminder(agentId: string, rowId: string, onNote: (words: string) => void) {
  const send = (action: string, input: object) =>
    void callBrok(action, { agentId, ...input }, doneSchema).catch(problem => onNote(wordsOf(problem)));
  return {
    undo: () => send('ask-again', { rowId, undo: true }),
    leave: () => send('ask-again', { rowId, leave: true }),
    pick: (choice: string) => send('ask-again', { rowId, pick: choice }),
    remind: (how: ReminderHabit) => send('ask-again-how', { how }),
    answer: () => document.getElementById('input')?.focus(),
  };
}
export type ReminderActions = ReturnType<typeof useReminder>;
