import { callLinkIn } from '../../lib/callLink.ts';
import { mascotPost } from '../../lib/notchLink.ts';
import { memory } from './repository.ts';
import { DAY_MS, midnightOf, MINUTE_MS, roundToTenth, today } from './time.ts';
import type { CalendarEvent, DayMeeting, FoundEvent } from './types.ts';

const LOOK_AGAIN_MS = 10 * MINUTE_MS;
const ANSWER_WITHIN_MS = 30_000;
const SOON_MS = 15 * MINUTE_MS;
const MOST_PEOPLE = 12;

const calendar: {
  day: string;
  readAt: number;
  events: CalendarEvent[];
  isReading: boolean;
  problem: string;
} = { day: '', readAt: 0, events: [], isReading: false, problem: '' };

const asEvent = (found: FoundEvent): CalendarEvent => ({
  title: String(found.title || 'Meeting').slice(0, 80),
  start: Number(found.start),
  end: Number(found.end),
  who: (found.attendees || []).slice(0, MOST_PEOPLE),
  where: String(found.location || found.url || '').slice(0, 200),
  link: callLinkIn(found.location, found.url, found.notes),
});

async function eventsOf(day: string) {
  const from = midnightOf(day);
  const args = { from, to: from + DAY_MS, wholeNotes: true };
  const reply = await mascotPost('/pim', { op: 'events', args }, { timeoutMs: ANSWER_WITHIN_MS });
  const found = (await reply.json()) as FoundEvent[] | { error?: string } | null;
  if (Array.isArray(found))
    return found.filter(event => !event.allDay && event.end > event.start).map(asEvent);
  if (found?.error) throw new Error(found.error);
  return [];
}

export async function refreshCalendar({ now = false } = {}) {
  const day = today();
  const isFresh = calendar.day === day && Date.now() - calendar.readAt < LOOK_AGAIN_MS;
  if (!memory().calendar || calendar.isReading || (isFresh && !now)) return;
  calendar.isReading = true;
  try {
    calendar.events = await eventsOf(day);
    calendar.day = day;
    calendar.problem = '';
  } catch (error) {
    calendar.problem = (error as Error).message || 'Calendar not available';
  } finally {
    calendar.readAt = Date.now();
    calendar.isReading = false;
  }
}

export function forgetCalendar() {
  calendar.day = '';
  calendar.events = [];
  calendar.problem = '';
}

export const calendarProblem = () => (memory().calendar ? calendar.problem : '');

export function calendarMeetings(day: string): DayMeeting[] {
  if (!memory().calendar || calendar.day !== day) return [];
  const midnight = midnightOf(day);
  return calendar.events.map(event => ({
    start: roundToTenth((event.start - midnight) / MINUTE_MS),
    end: roundToTenth((event.end - midnight) / MINUTE_MS),
    title: event.title,
    calendar: true,
  }));
}

export const eventsToday = () => (memory().calendar && calendar.day === today() ? [...calendar.events] : []);

const earliestOf = (events: CalendarEvent[]) =>
  events.sort((one, other) => one.start - other.start)[0] || null;

export function nextMeeting() {
  if (!memory().calendar) return null;
  const now = Date.now();
  const soon = calendar.events.filter(({ start }) => start > now && start - now <= SOON_MS);
  const next = earliestOf(soon);
  return next && { title: next.title, start: next.start };
}

export function upcoming(startingNow = false) {
  if (!memory().calendar) return null;
  const now = Date.now();
  const isNear = ({ start }: CalendarEvent) => start - now < SOON_MS && now - start < SOON_MS;
  const next = earliestOf(
    calendar.events.filter(event => event.end > now && (!startingNow || isNear(event))),
  );
  return next && { ...next };
}
