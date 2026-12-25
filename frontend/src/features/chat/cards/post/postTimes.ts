import type { PostCard } from '@shared/postCard.ts';
import type { PostState } from './postStates.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const SOONEST_EVENING = 25 * MINUTE;

export type TimeName = '20' | 'eve' | 'tom' | 'own';
interface TimeChoice {
  name: TimeName;
  words: string;
  at: number;
}

function atHour(daysAhead: number, hour: number) {
  const today = new Date();
  return new Date(today.getFullYear(), today.getMonth(), today.getDate() + daysAhead, hour).getTime();
}

export function timesToOffer(best?: number | null): TimeChoice[] {
  const evening = best ?? 19;
  const morning = best ?? 9;
  const tonight = atHour(0, evening);
  const isTonightAhead = tonight > Date.now() + SOONEST_EVENING;
  const dayPart = evening >= 17 ? 'Tonight' : 'Today';
  return [
    { name: '20', words: 'In 20 minutes', at: 0 },
    ...(isTonightAhead ? [{ name: 'eve' as const, words: `${dayPart}, ${evening}:00`, at: tonight }] : []),
    { name: 'tom', words: `Tomorrow, ${morning}:00`, at: atHour(1, morning) },
    { name: 'own', words: 'Pick a time', at: 0 },
  ];
}

export function plannedTime({ isLater, time, ownTime }: PostState, { best }: PostCard) {
  if (!isLater || !time) return 0;
  if (time === '20') return Date.now() + 20 * MINUTE;
  if (time === 'own') return ownTime ? new Date(ownTime).getTime() : Date.now() + HOUR;
  return timesToOffer(best).find(({ name }) => name === time)?.at ?? 0;
}

export function inAnHour() {
  const offset = new Date().getTimezoneOffset() * MINUTE;
  return new Date(Date.now() - offset + HOUR).toISOString().slice(0, 16);
}
