import type { MapNode } from '../types.ts';
import type { MapDraft } from './draft.ts';

const SHORTEST_WORD = 4;
const LEAST_SHARED = 6;
const SPREAD = 7;
const NOT_WOVEN = ['bot', 'hub', 'room'];
const COMMON = new Set(
  'about after again also because been before being between both could does doing done each even every from have here into just like made make many more most much must only other over same should some such than that their them then there these they this those through very want were what when where which while will with would your youre brok bots item items image images jpeg file note update updates something things today'.split(
    ' ',
  ),
);

const wordsOf = ({ name, detail }: MapNode) =>
  new Set(
    `${name || ''} ${detail || ''}`
      .toLowerCase()
      .replace(/\.(png|jpe?g|webp|gif|mp4|mov)\b/g, ' ')
      .split(/[^a-z]+/)
      .filter(word => word.length >= SHORTEST_WORD && !COMMON.has(word))
      .map(word => word.replace(/s$/, '')),
  );

function whoSays(wordSets: Set<string>[]) {
  const places = new Map<string, number[]>();
  wordSets.forEach((words, index) => {
    for (const word of words) {
      const sharing = places.get(word);
      if (sharing) sharing.push(index);
      else places.set(word, [index]);
    }
  });
  return places;
}

export function weave({ nodes, link }: MapDraft) {
  const pool = nodes.filter(({ type }) => !NOT_WOVEN.includes(type));
  const wordSets = pool.map(wordsOf);
  const places = whoSays(wordSets);
  const mostShared = Math.max(LEAST_SHARED, Math.round(pool.length / 12));
  const woven = new Set<string>();

  const partnerOf = (index: number) => {
    const [rarest] = [...wordSets[index]!]
      .map(word => places.get(word)!)
      .filter(sharing => sharing.length > 1 && sharing.length <= mostShared)
      .sort((one, other) => one.length - other.length);
    if (!rarest) return undefined;
    const others = rarest.filter(other => other !== index);
    const ofOtherType = others.find(other => pool[other]!.type !== pool[index]!.type);
    return ofOtherType ?? others[(index * SPREAD) % others.length];
  };

  pool.forEach(({ id }, index) => {
    const partner = partnerOf(index);
    if (partner === undefined) return;
    const pair = [index, partner].sort((one, other) => one - other).join(':');
    if (woven.has(pair)) return;
    woven.add(pair);
    link(id, pool[partner]!.id, 'weave');
  });
}
