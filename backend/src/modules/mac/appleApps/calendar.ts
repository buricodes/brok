import { askApple } from './ask.ts';
import { clockOf, dayOf, isDateOnly, readDate, startOfToday } from './dates.ts';
import { number, text, yesOrNo } from '../../../lib/toolInput.ts';

interface CalendarEvent {
  title?: string;
  calendar: string;
  start: number;
  end: number;
  allDay?: boolean;
  location?: string;
  attendees?: string[];
  repeats?: boolean;
  url?: string;
  notes?: string;
}
interface CalendarList {
  title: string;
  account: string;
  writable: boolean;
}
interface EventSearch {
  from?: string;
  to?: string;
  days?: number;
  calendar?: string;
  query?: string;
}
interface NewEvent {
  title: string;
  start: string;
  end?: string;
  all_day?: boolean;
  calendar?: string;
  location?: string;
  notes?: string;
  alert_minutes?: number;
}

const DAY_MS = 86400_000;
const MOST_DAYS = 366;
const MOST_ATTENDEES = 6;

function describeEvent(event: CalendarEvent) {
  const span = event.allDay ? 'all day' : `${clockOf(event.start)} to ${clockOf(event.end)}`;
  const details = [
    event.location && `at ${event.location}`,
    event.attendees?.length && `with ${event.attendees.slice(0, MOST_ATTENDEES).join(', ')}`,
    event.repeats && 'repeats',
    event.url,
  ]
    .filter(Boolean)
    .join('; ');
  const notes = event.notes ? `\n  ${event.notes.replace(/\s+/g, ' ')}` : '';
  return `- ${span}: ${event.title || '(no title)'} [${event.calendar}]${details ? ' ' + details : ''}${notes}`;
}

function describeByDay(events: CalendarEvent[]) {
  const days = new Map<string, string[]>();
  for (const event of events) {
    const day = dayOf(event.start);
    days.set(day, [...(days.get(day) || []), describeEvent(event)]);
  }
  return [...days].map(([day, lines]) => `## ${day}\n${lines.join('\n')}`).join('\n\n');
}

async function findEvents(agentId: string, search: EventSearch) {
  const from = readDate(search.from, startOfToday());
  const days = Math.min(MOST_DAYS, Math.max(1, Number(search.days) || 1));
  const to = readDate(search.to, from + days * DAY_MS);
  const events = await askApple<CalendarEvent[]>('events', {
    from,
    to,
    calendar: search.calendar || '',
    query: search.query || '',
  });
  if (!events.length) return `No events between ${dayOf(from)} and ${dayOf(to - 1)}.`;
  return describeByDay(events);
}

function momentFrom(text: string | undefined, what: string) {
  const moment = text ? readDate(text) : undefined;
  if (!moment) throw new Error(`Say when the event ${what}, as YYYY-MM-DDTHH:MM.`);
  return moment;
}

interface CalendarEntry {
  title: string;
  start: number;
  end?: number;
  allDay?: boolean;
  calendar?: string;
  location: string;
  notes: string;
  alertMinutes?: number;
}
export const addToCalendar = (entry: CalendarEntry) =>
  askApple<{ calendar: string }>('addEvent', { allDay: false, calendar: '', ...entry });

async function addEvent(agentId: string, event: NewEvent) {
  const allDay = !!event.all_day || isDateOnly(event.start);
  const start = momentFrom(event.start, 'starts');
  const alert = event.alert_minutes;
  const { calendar } = await addToCalendar({
    title: String(event.title),
    start,
    ...(event.end ? { end: momentFrom(event.end, 'ends') } : {}),
    allDay,
    calendar: event.calendar || '',
    location: event.location || '',
    notes: event.notes || '',
    ...(alert === undefined ? {} : { alertMinutes: Number(alert) }),
  });
  const time = allDay ? ' (all day)' : ` at ${clockOf(start)}`;
  return `Added "${event.title}" on ${dayOf(start)}${time} to the ${calendar} calendar.`;
}

async function listCalendars(agentId: string, input: { kind?: string }) {
  const kind = input.kind === 'reminders' ? 'reminders' : 'calendar';
  const calendars = await askApple<CalendarList[]>('calendars', { kind }, kind);
  const lines = calendars.map(
    ({ title, account, writable }) => `- ${title} (${account})${writable ? '' : ', read only'}`,
  );
  return lines.join('\n') || 'None.';
}

export const TOOLS = [
  {
    name: 'calendar_events',
    description:
      "Read the user's calendar on this Mac (every account synced to Apple Calendar, repeating events included). Use for what's on today, tomorrow or this week, finding free time, or looking up a meeting. Dates are the user's local time.",
    inputSchema: {
      type: 'object',
      properties: {
        from: text('Start, YYYY-MM-DD or YYYY-MM-DDTHH:MM (default: start of today)'),
        to: text('End, same format (default: from plus days)'),
        days: number('How many days from the start when no end is given (default 1)'),
        calendar: text('Optional: one calendar by name'),
        query: text('Optional: only events whose title, place or notes contain this'),
      },
    },
    run: findEvents,
  },
  {
    name: 'add_calendar_event',
    description:
      "Add an event to the user's calendar. Only when the user asks for it, or clearly agreed. Confirm back what you added (title, day and time, calendar).",
    inputSchema: {
      type: 'object',
      required: ['title', 'start'],
      properties: {
        title: text('Event title'),
        start: text('Start, YYYY-MM-DDTHH:MM local time (or YYYY-MM-DD with all_day)'),
        end: text('Optional end (default one hour later)'),
        all_day: yesOrNo('All day event'),
        calendar: text("Optional calendar name (default: the user's default calendar)"),
        location: text('Optional place'),
        notes: text('Optional notes'),
        alert_minutes: number('Optional alert this many minutes before'),
      },
    },
    run: addEvent,
  },
  {
    name: 'list_calendars',
    description:
      'List the calendars or reminders lists on this Mac, with their account and whether you can add to them.',
    inputSchema: {
      type: 'object',
      properties: { kind: { type: 'string', enum: ['calendar', 'reminders'] } },
    },
    run: listCalendars,
  },
];
