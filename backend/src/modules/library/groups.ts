import { MOODS, TOPICS, type Rule } from './groupRules.ts';
import type { Groups, IndexedClip } from './types.ts';

const LONGEST_NAME = 40;
const NOT_A_NAME = /^(unknown|unidentified|a |the |two |man|woman|group|crowd|actor|none|various|anonymous)/i;
const DESCRIBES_ROLE = /^(as|animated|cartoon|tv|film|host)/i;

const asList = (value: unknown) => ([] as unknown[]).concat(value ?? []);
const asWords = (value: unknown) =>
  asList(value)
    .flatMap(part => String(part).split(','))
    .map(word => word.trim())
    .filter(Boolean);

function firstFitting(rules: Rule[], words: string[]) {
  for (const word of words) for (const [name, fits] of rules) if (fits.test(word)) return name;
  return '';
}

function personName(described: string) {
  const name = described
    .replace(/\((as )?([^)]*)\)/i, (_match, _as, inside) =>
      DESCRIBES_ROLE.test(inside) ? '' : ` | ${inside}`,
    )
    .split('|')[0]!
    .replace(/["“”]/g, '')
    .trim();
  const isName =
    name.length > 1 && name.length < LONGEST_NAME && /^\p{Lu}/u.test(name) && !NOT_A_NAME.test(name);
  return isName ? name : '';
}

function moodOf(emotion: unknown) {
  const words = asWords(emotion);
  return firstFitting(MOODS, words) || (words.length ? 'Something else' : '');
}

function topicOf(topics: unknown) {
  const words = asWords(topics);
  const specific = words.filter(word => !/^general$/i.test(word));
  return firstFitting(TOPICS, specific) || (words.length ? 'Fits anything' : '');
}

export function groupsOf(clip: Pick<IndexedClip, 'people' | 'emotion' | 'topics'>): Groups {
  const feel = moodOf(clip.emotion);
  const topic = topicOf(clip.topics);
  const person = asList(clip.people)
    .map(described => personName(String(described)))
    .find(Boolean);
  return { ...(feel && { feel }), ...(topic && { topic }), ...(person && { person }) };
}
