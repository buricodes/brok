import * as Calendar from './calendar.ts';
import * as Contacts from './contacts.ts';
import * as Notes from './notes.ts';
import * as Reminders from './reminders.ts';

export { askApple } from './ask.ts';
export { addToCalendar } from './calendar.ts';
export type { Contact } from './contacts.ts';
export const TOOLS = [...Calendar.TOOLS, ...Reminders.TOOLS, ...Contacts.TOOLS, ...Notes.TOOLS];
