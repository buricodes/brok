import type { FoundThing } from '@shared/talks.ts';
import { HOME } from '@/lib/home.ts';
import { plainText, wordsOf } from './words.ts';

export const pictureAddress = (picture: string) =>
  `${HOME}/brok/app/link-picture?k=${encodeURIComponent(picture)}`;

export function picturesIn(words: string[], found: FoundThing[]) {
  const said = words.map(plainText);
  const places = new Map<number, string>();
  for (const { name, picture } of found) {
    const wanted = wordsOf(plainText(name));
    const place = said.findIndex((_, start) =>
      wanted.every((word, step) => said[start + step]?.replace(/'s$/, '') === word),
    );
    if (wanted.length && place >= 0 && !places.has(place)) places.set(place, picture);
  }
  return places;
}
