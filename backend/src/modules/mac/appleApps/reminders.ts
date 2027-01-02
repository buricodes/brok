import { askApple } from './ask.ts';
import { clockOf, dayOf, isDateOnly, readDate } from './dates.ts';
import { text, yesOrNo } from '../../../lib/toolInput.ts';

interface Reminder {
  id: string;
  title: string;
  list: string;
  due?: number;
  dueHasTime?: boolean;
  priority?: number;
  completed?: boolean;
  notes?: string;
}
interface ReminderSearch {
  list?: string;
  query?: string;
  include_completed?: boolean;
}
interface NewReminder {
  title: string;
  due?: string;
  list?: string;
  notes?: string;
  priority?: string;
}

const PRIORITY: Record<string, number> = { high: 1, medium: 5, low: 9 };
const MEDIUM = 5;

function priorityName(priority = 0) {
  if (priority === MEDIUM) return 'medium';
  if (priority > MEDIUM) return 'low';
  return priority >= 1 && priority < MEDIUM ? 'high' : '';
}

function describeDue({ due, dueHasTime, completed }: Reminder) {
  if (!due) return '';
  const time = dueHasTime ? ' ' + clockOf(due) : '';
  const isOverdue = !completed && due < Date.now();
  return ` due ${dayOf(due)}${time}${isOverdue ? ' (overdue)' : ''}`;
}

function describeReminder(reminder: Reminder) {
  const priority = priorityName(reminder.priority);
  const notes = reminder.notes ? `\n  ${reminder.notes.replace(/\s+/g, ' ')}` : '';
  return `- ${reminder.completed ? '[done] ' : ''}${reminder.title} [${reminder.list}]${describeDue(reminder)}${priority ? `, ${priority} priority` : ''} (id ${reminder.id})${notes}`;
}

async function findReminders(agentId: string, search: ReminderSearch) {
  const reminders = await askApple<Reminder[]>(
    'reminders',
    {
      list: search.list || '',
      query: search.query || '',
      includeCompleted: !!search.include_completed,
    },
    'reminders',
  );
  return reminders.length ? reminders.map(describeReminder).join('\n') : 'No reminders.';
}

async function addReminder(agentId: string, reminder: NewReminder) {
  const due = reminder.due ? readDate(reminder.due) : undefined;
  const priority = PRIORITY[reminder.priority!];
  const added = await askApple<Reminder>(
    'addReminder',
    {
      title: String(reminder.title),
      due,
      dueHasTime: due !== undefined && !isDateOnly(reminder.due),
      list: reminder.list || '',
      notes: reminder.notes || '',
      ...(priority ? { priority } : {}),
    },
    'reminders',
  );
  const when = added.due
    ? `, due ${dayOf(added.due)}${added.dueHasTime ? ' at ' + clockOf(added.due) : ''}`
    : '';
  return `Added the reminder "${added.title}" to ${added.list}${when}. (id ${added.id})`;
}

async function completeReminder(agentId: string, { id, undo }: { id: string; undo?: boolean }) {
  const reminder = await askApple<Reminder>(
    'completeReminder',
    { id: String(id), completed: !undo },
    'reminders',
  );
  return `${reminder.completed ? 'Ticked off' : 'Reopened'} "${reminder.title}".`;
}

export const TOOLS = [
  {
    name: 'reminders',
    description:
      "Read the user's Apple Reminders: open ones sorted by due date (overdue marked), or also those finished in the last two weeks. Use when the user asks what they need to do, what's due, or during a daily check.",
    inputSchema: {
      type: 'object',
      properties: {
        list: text('Optional: one list by name'),
        query: text('Optional: only reminders containing this'),
        include_completed: yesOrNo('Also show reminders finished in the last 14 days'),
      },
    },
    run: findReminders,
  },
  {
    name: 'add_reminder',
    description:
      'Add a reminder to Apple Reminders so it alerts the user on their Mac and phone. Use when the user says remind me, or agreed to one. A due time makes it alert at that moment.',
    inputSchema: {
      type: 'object',
      required: ['title'],
      properties: {
        title: text('What to be reminded of'),
        due: text('Optional: YYYY-MM-DDTHH:MM local time, or YYYY-MM-DD for a day with no time'),
        list: text('Optional list name (default list otherwise)'),
        notes: text('Optional notes'),
        priority: { type: 'string', enum: ['high', 'medium', 'low'] },
      },
    },
    run: addReminder,
  },
  {
    name: 'complete_reminder',
    description:
      'Tick off a reminder (or untick it with undo) by its id from the reminders tool. Only when the user says it is done.',
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: { id: text('Reminder id'), undo: yesOrNo('Mark it as not done again') },
    },
    run: completeReminder,
  },
];
