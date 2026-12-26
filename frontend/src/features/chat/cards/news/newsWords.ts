import type { Learnt, NewsItem } from '@shared/postedCards.ts';
import { DAY, isSameDay } from '@/lib/times.ts';

const WORDS_A_SECOND = 3.6;
const STEP = 5;
const DAYS = 7;

export const LENGTHS = ['Headlines only', 'Short', 'In between', 'Longer', 'Everything'];

const levelOf = (item: number, sentence: number) => (item ? 2 : 1) + (sentence ? 2 : 0);

export const shownOf = ({ more }: NewsItem, item: number, level: number) =>
  more.filter((_, sentence) => levelOf(item, sentence) <= level);

export function secondsToRead(items: NewsItem[], level: number) {
  const text = items.flatMap((item, place) => [item.headline, ...shownOf(item, place, level)]).join(' ');
  return Math.max(STEP, Math.ceil(text.split(' ').length / WORDS_A_SECOND / STEP) * STEP);
}

export interface WeekDay {
  name: string;
  isToday: boolean;
  learnt: string;
}
export function weekOf(now: number, learnt: Learnt[]): WeekDay[] {
  const sinceMonday = (new Date(now).getDay() + 6) % DAYS;
  return Array.from({ length: DAYS }, (_, day) => {
    const time = now + (day - sinceMonday) * DAY;
    return {
      name: new Date(time).toLocaleDateString('en-GB', { weekday: 'short' }),
      isToday: day === sinceMonday,
      learnt: learnt.findLast(({ at }) => isSameDay(at, time))?.words ?? '',
    };
  });
}
