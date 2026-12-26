import * as Config from '../../../config/config.ts';
import * as DayLog from '../../day/index.ts';
import { canGoIn } from './computer.ts';
import { seatOf, wasThere } from './seats.ts';
import type { Call } from './types.ts';
import { visitNow } from './visitNow.ts';

export const NEEDS_KEY = 'Add a Deepgram key in Settings, Accounts and keys, so Brok can listen';
export const NEEDS_DOCKER = 'Brok goes in from its own computer, and that needs Docker';

const dayOf = (at: number) => new Date(at).toLocaleDateString('sv-SE');

export function eventsToday() {
  const events = DayLog.eventsToday().sort((one, other) => one.start - other.start);
  return events.map(event => ({ ...event, key: `${event.link}|${event.title}|${dayOf(event.start)}` }));
}

export function callFor(key: string): Call | null {
  const event = eventsToday().find(each => each.key === key);
  const { seat, say } = seatOf(key);
  if (!event?.link || seat === 'me') return null;
  const { title, link, start, end } = event;
  return { key, title, link, start, end, seat, say };
}

export function missing() {
  if (!Config.get().deepgramKey) return NEEDS_KEY;
  return canGoIn() ? '' : NEEDS_DOCKER;
}

export function today() {
  const visit = visitNow();
  return eventsToday().map(({ key, title, start, end, who, link }) => {
    const { seat, say, why = '' } = seatOf(key);
    const isHere = visit?.key === key;
    return {
      key,
      title,
      start,
      end,
      who,
      hasLink: !!link,
      seat,
      say,
      state: isHere ? visit.state : wasThere({ key, start, end }) ? ('left' as const) : ('' as const),
      why: isHere ? visit.why : why,
    };
  });
}
