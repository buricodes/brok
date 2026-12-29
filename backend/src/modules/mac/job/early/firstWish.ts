import type { Place } from './places.ts';

const BEFORE =
  /^(?:(?:(?:a|eh|he|hay)(?=[\s,.]+bro(?:oke?|ke?|ck)\b)|hey|hi|okay|ok|so|um|uh|well|now|please|brok|brooke?|broke|brock|quickly|just|can you|could you|would you|will you|let's|go ahead and|i want you to|i need you to)[\s,.]+)*/i;
const OPENS =
  /^(?:open up|open|launch|go to|pull up|bring up|switch to|start up)\s+(?:up\s+)?(?:(?:my|the)\s+)?/i;
const ADDRESS = /^((?:[a-z0-9-]+\.)+(?:com|org|net|io|app|dev|ai|co|ch|de|uk|fr|it|eu))(?=$|[\s,.!?])/i;
const AFTER_NAME = /^(?:$|[\s,.!?])/;

export interface FirstWish extends Place {
  isFollowed: boolean;
}

function placeAt(words: string, places: Place[]): FirstWish | null {
  const address = ADDRESS.exec(words)?.[1];
  const lower = words.toLowerCase();
  const place = address
    ? { name: address.toLowerCase(), target: `https://${address.toLowerCase()}` }
    : places.find(({ name }) => lower.startsWith(name) && AFTER_NAME.test(lower.slice(name.length)));
  if (!place) return null;
  return { ...place, isFollowed: /[\p{L}\p{N}]/u.test(words.slice(place.name.length)) };
}

export function firstWish(said: string, places: Place[]): FirstWish | null {
  const words = said.trim().replace(BEFORE, '');
  const opening = OPENS.exec(words);
  return opening ? placeAt(words.slice(opening[0].length), places) : null;
}
