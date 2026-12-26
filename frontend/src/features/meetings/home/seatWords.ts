import type { Seat, TodayMeeting } from '@shared/meetings.ts';

const SEATS: Record<Seat, string> = {
  me: 'Your notes are up to you',
  listen: 'Brok sits in and writes the notes',
  away: 'Brok goes, you get the notes',
};
const STATES: Record<TodayMeeting['state'], string> = {
  '': '',
  joining: 'Brok is on the way in',
  waiting: 'Brok waits to be let in',
  in: 'Brok is in the call',
  answering: 'Brok is writing an answer',
  leaving: 'Brok is leaving',
  left: 'Brok was there',
};

export const seatInWords = ({ hasLink, seat, state, why }: TodayMeeting) => {
  if (!hasLink) return 'No call link in your calendar, so only you can go';
  return why || (seat !== 'me' && STATES[state]) || SEATS[seat];
};
export const isInside = ({ state }: TodayMeeting) => !!state && state !== 'left';
export const visitInWords = (state: TodayMeeting['state'], mayAnswer: boolean) => {
  if (state === 'in') return mayAnswer ? 'Writing notes' : 'Listening only';
  return state === 'answering' ? 'Writing an answer' : STATES[state];
};
