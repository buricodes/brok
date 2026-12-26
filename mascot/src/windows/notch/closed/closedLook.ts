import { CAMERA_WIDTH, type Look } from '../frame/look.ts';
import { closedMeetingLook } from '../meeting/closedMeetingLook.ts';
import { dayEar } from '../day/dayEar.ts';
import { minutesUntil } from '../parts/times.ts';
import { botOf, brokIn } from '../state/bots.ts';
import type { NotchState } from '../state/types.ts';

const LEAST_SIDE = 44;
const LETTER = 6.4;
const MOST_FACES = 4;
const MAC_SIDE = 186;
const PICKING_SIDE = 150;
const TRANSLATING_SIDE = 100;
const CLOCK_SIDE = 56;
const CARD_SIDE = 22;
const LONGEST_TITLE = 22;

type ClosedKind = 'busy' | 'mac' | 'meeting' | 'picking' | 'quiet';
type QuietKind = 'card' | 'day' | 'new' | 'next' | 'nothing' | 'soon' | 'translating';

const closed = (width: number): Look => ({ width: Math.round(width), height: 34, radius: 14 });

export const flashNow = ({ flash, time }: NotchState) => (flash && time < flash.until ? flash.text : '');

export const countBusy = ({ working, talk }: NotchState['news']) =>
  working.length + (talk?.lookups.length ?? 0);

export function closedKind(state: NotchState): ClosedKind {
  const { isPicking, news, meeting, pending } = state;
  if (isPicking) return 'picking';
  if (news.mac) return 'mac';
  const hasLine = meeting.now?.mode === 'live' || meeting.now?.mode === 'writing';
  if (hasLine && !flashNow(state)) return 'meeting';
  return countBusy(news) || pending.length || flashNow(state) ? 'busy' : 'quiet';
}

export function busyFaces({ news, pending }: NotchState) {
  if (news.working.length) return news.working.slice(0, MOST_FACES);
  return pending[0] ? [botOf(news, pending[0].botId)] : [brokIn(news)];
}

export const soonMeeting = ({ news, time }: NotchState) => {
  const soon = news.day?.soon;
  return soon && soon.start > time ? soon : null;
};
export function soonWords(state: NotchState) {
  const soon = soonMeeting(state);
  if (!soon) return '';
  const { title, start } = soon;
  const short = title.length > LONGEST_TITLE ? `${title.slice(0, LONGEST_TITLE - 1).trimEnd()}…` : title;
  return `${short} in ${minutesUntil(start, state.time)} min`;
}

export function quietKind(state: NotchState): QuietKind {
  const { translation, card, unread, news } = state;
  if (soonMeeting(state)) return 'soon';
  if (translation.on) return 'translating';
  if (card) return 'card';
  if (unread) return 'new';
  if (dayEar(news.day)) return 'day';
  return news.next ? 'next' : 'nothing';
}

function quietSide(state: NotchState) {
  switch (quietKind(state)) {
    case 'soon':
      return 30 + soonWords(state).length * LETTER;
    case 'card':
      return CARD_SIDE + 12;
    case 'new':
      return 19 + (String(state.unread).length + 4) * 6.6 + 12;
    case 'day':
      return (dayEar(state.news.day)?.width ?? 0) + 12;
    case 'next':
      return CLOCK_SIDE + 12;
    default:
      return 0;
  }
}

function busySide(state: NotchState) {
  const faces = 21 + (busyFaces(state).length - 1) * 21;
  const flash = flashNow(state);
  return Math.max(faces, flash ? 20 + flash.length * 7 : 40) + 16;
}

function sideOf(state: NotchState) {
  switch (closedKind(state)) {
    case 'picking':
      return PICKING_SIDE;
    case 'mac':
      return MAC_SIDE;
    case 'busy':
      return busySide(state);
    default:
      return state.translation.on && !soonMeeting(state)
        ? TRANSLATING_SIDE
        : Math.max(LEAST_SIDE, quietSide(state));
  }
}

export const closedLook = (state: NotchState): Look =>
  closed(
    closedKind(state) === 'meeting'
      ? CAMERA_WIDTH + closedMeetingLook(state)
      : CAMERA_WIDTH + 2 * sideOf(state),
  );
