import * as Calendar from './calendar.ts';
import * as Contacts from './contacts.ts';
import * as Notes from './notes.ts';
import * as Reminders from './reminders.ts';

export { addToCalendar } from './calendar.ts';
export const TOOLS = [...Calendar.TOOLS, ...Reminders.TOOLS, ...Contacts.TOOLS, ...Notes.TOOLS];
