import type { Place } from '@shared/handyCards.ts';
import { inWords, startOfSentence } from '@/lib/fewInWords.ts';

const minutes = (count: number) => `${count} ${count === 1 ? 'minute' : 'minutes'} on foot`;
const metresInWords = (metres: number) =>
  metres < 1000
    ? `${metres} m`
    : `${(metres / 1000).toLocaleString('en-GB', { maximumFractionDigits: 1 })} km`;

export function factsOf({ rating, kind, walk }: Place) {
  const facts = [
    rating && `${rating.toLocaleString('en-GB', { maximumFractionDigits: 1 })} stars`,
    kind,
    walk && `${minutes(walk.minutes)} (${metresInWords(walk.metres)})`,
  ];
  return startOfSentence(facts.filter(Boolean).join(', '));
}

const forPeople = (people?: number) => {
  if (!people) return '';
  return people === 1 ? ' for one' : ` for ${inWords(people)}`;
};
export const bookingLabel = (time: string, people?: number) => `Book ${time}${forPeople(people)}`;
export const bookingWish = ({ name, address }: Place, time: string, people?: number) =>
  `Book a table at ${name}, ${address}, at ${time}${forPeople(people)}.`;
