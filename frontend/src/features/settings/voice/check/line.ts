const NOON = 12;
const EVENING = 18;
const LOOK_AHEAD = 4;

const hour = new Date().getHours();
const partOfDay = hour < NOON ? 'morning' : hour < EVENING ? 'afternoon' : 'evening';

export const LINE = `Good ${partOfDay} Brok, what is on for today?`.split(' ');
export const REPLY = `${partOfDay.charAt(0).toUpperCase()}${partOfDay.slice(1)}! I hear you loud and clear.`;
export const REPLY_WORDS = REPLY.split(' ');
export const ENOUGH_WORDS = 5;

const plain = (word: string) => word.toLowerCase().replace(/[^a-z']/g, '');
const WANTED = LINE.map(plain);
const SOUNDS_LIKE_BROK = /^(br?o+[ck]+e?|b?rock|brogue?|bro)$/;

const isClose = (said: string, wanted: string) =>
  said === wanted ||
  (wanted === 'brok' && SOUNDS_LIKE_BROK.test(said)) ||
  (wanted === 'what' && said === "what's") ||
  (wanted === 'today' && said === 'day');

export function matchLine(text: string) {
  const said = text.split(/\s+/).map(plain).filter(Boolean);
  let next = 0;
  let hits = 0;
  let upTo = 0;
  WANTED.forEach((wanted, index) => {
    const found = said.findIndex((word, at) => at >= next && at < next + LOOK_AHEAD && isClose(word, wanted));
    if (found < 0) return;
    next = found + (said[found] === "what's" ? 0 : 1);
    hits++;
    upTo = index + 1;
  });
  return { hits, upTo };
}
