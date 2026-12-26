import { callLinkIn } from '../../../lib/callLink.ts';
import { now } from '../../../lib/store.ts';
import { seatSchema } from '../../../../../shared/meetings.ts';
import { changed } from '../changes.ts';
import * as Live from '../live/index.ts';
import { prepareComputer } from './computer.ts';
import { forgetVisits, saveSeat, seatOf } from './seats.ts';
import { callFor, eventsToday, missing, today } from './today.ts';
import { leave, visitCall } from './visit.ts';
import { changeVisit, visitNow } from './visitNow.ts';

export { describeVisit } from './visitNow.ts';
export { startWatching } from './watch.ts';
export { today };

const LONGEST_SAY = 400;
const HOUR_MS = 3600_000;
const DONE = { ok: true };

function requireReady() {
  const lacks = missing();
  if (lacks) throw new Error(lacks);
}

export function takeSeat({ key, seat: asked, say }: { key?: unknown; seat?: unknown; say?: unknown }) {
  const seat = seatSchema.parse(asked);
  const event = eventsToday().find(each => each.key === key);
  if (!event) throw new Error('That meeting is not in your calendar any more');
  if (seat !== 'me') {
    if (!event.link) throw new Error('There is no call link in the calendar');
    requireReady();
    prepareComputer().catch(() => {});
  }
  const words = say === undefined ? seatOf(event.key).say : String(say).trim().slice(0, LONGEST_SAY);
  forgetVisits(event);
  saveSeat(event.key, { seat, say: words, why: '' });
  const visit = visitNow();
  if (visit?.key === event.key) {
    if (seat === 'me') leave();
    else changeVisit({ seat, say: words, mayAnswer: seat === 'away' });
  }
  changed();
  return { today: today() };
}

function go(call: Parameters<typeof visitCall>[0]) {
  requireReady();
  if (visitNow() || Live.current()) throw new Error('Brok is already in a meeting');
  visitCall(call).catch(() => {});
  return DONE;
}

function goNow({ link: given }: { link?: unknown }) {
  const link = callLinkIn(String(given || ''));
  if (!link) throw new Error('Paste a link to a Google Meet, Zoom or Teams call');
  return go({ key: link, title: '', link, start: now(), end: now() + HOUR_MS, seat: 'listen', say: '' });
}

function goAgain({ key }: { key?: unknown }) {
  const call = callFor(String(key));
  if (!call) throw new Error('That meeting is not in your calendar any more');
  forgetVisits(call);
  saveSeat(call.key, { why: '' });
  return go(call);
}

export const OPS = {
  'meet-seat': takeSeat,
  'meet-go': goNow,
  'meet-go-again': goAgain,
  'meet-send-out': () => {
    leave();
    return DONE;
  },
  'meet-may-answer': ({ isOn }: { isOn?: unknown }) => {
    changeVisit({ mayAnswer: !!isOn });
    return DONE;
  },
};
