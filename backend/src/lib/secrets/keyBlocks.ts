const START = /-----BEGIN [A-Z ]{0,40}PRIVATE KEY(?: BLOCK)?-----/g;
const END = /-----END [A-Z ]{0,40}PRIVATE KEY(?: BLOCK)?-----/g;
const SHORTEST_KEY = 30;
const LONGEST_KEY = 20_000;
const LOOKED_AT = 2000;
const FIRST_LINES = 5;
const KEY_TEXT = /[A-Za-z0-9+/=]{40}/;

const isCutOffKey = (after: string) =>
  after
    .slice(0, LOOKED_AT)
    .split(/\n|\\n/)
    .slice(1, FIRST_LINES)
    .some(line => KEY_TEXT.test(line));

export function hideKeyBlocks(text: string, cover: string) {
  const ends = [...text.matchAll(END)].map(({ index, 0: words }) => ({
    from: index,
    to: index + words.length,
  }));
  let shown = '';
  let place = 0;
  let next = 0;
  for (const { index, 0: words } of text.matchAll(START)) {
    if (index < place) continue;
    const inside = index + words.length;
    while (next < ends.length && ends[next]!.from < inside + SHORTEST_KEY) next += 1;
    const end = ends[next];
    if (end && end.from - inside <= LONGEST_KEY) {
      shown += text.slice(place, index) + cover;
      place = end.to;
    } else if (isCutOffKey(text.slice(inside, inside + LOOKED_AT)))
      return shown + text.slice(place, index) + cover;
  }
  return shown + text.slice(place);
}
