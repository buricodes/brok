import type { Check, Wish } from '@shared/checks.ts';
import { counted } from '@/lib/counted.ts';
import { inWords, startOfSentence } from '@/lib/fewInWords.ts';

export interface Piece {
  text: string;
  wish?: number;
}

export function piecesOf(words: string, wishes: Wish[]) {
  const pieces: Piece[] = [];
  let from = 0;
  wishes.forEach((wish, index) => {
    const at = words.indexOf(wish.words, from);
    if (at < 0) return;
    if (at > from) pieces.push({ text: words.slice(from, at) });
    pieces.push({ text: wish.words, wish: index });
    from = at + wish.words.length;
  });
  if (from < words.length) pieces.push({ text: words.slice(from) });
  return pieces;
}

const amount = (wishes: Wish[], state: Wish['state']) => wishes.filter(wish => wish.state === state).length;
const things = (count: number, rest: string) =>
  `${startOfSentence(inWords(count))} ${count === 1 ? 'thing is' : 'things are'} ${rest}`;

interface Said {
  title: string;
  note: string;
}

function doneWords({ wishes }: Check, worker: string): Said {
  const missing = amount(wishes, 'missing');
  const unsure = amount(wishes, 'unsure');
  const left = amount(wishes, 'left');
  if (missing)
    return { title: things(missing, 'still missing'), note: `Tell ${worker} how you want to go on.` };
  if (unsure === wishes.length)
    return { title: 'This could not be checked', note: 'Have a look at it yourself.' };
  if (unsure)
    return {
      title: 'Almost everything is there',
      note: `${counted(unsure, 'thing')} could not be checked, so have a look yourself.`,
    };
  if (left) return { title: 'The rest is there', note: 'Without what you left out.' };
  return { title: 'Everything you asked for is there', note: '' };
}

export function saidOf(check: Check, worker: string): Said {
  const { state, by, wishes, why = '' } = check;
  const isOwn = by.name === worker;
  if (state === 'waiting')
    return { title: `${worker}’s work is about to be checked`, note: 'It starts as soon as a Bot is free.' };
  if (state === 'checking')
    return {
      title: isOwn ? `${worker} is trying it out once more` : `${by.name} is trying out ${worker}’s work`,
      note: 'It goes through your message, one thing at a time.',
    };
  if (state === 'missing') {
    const count = amount(wishes, 'missing');
    const them = count === 1 ? 'it' : 'them';
    const again = isOwn ? 'Then it is checked again.' : `${by.name} looks again after that.`;
    return {
      title: things(count, 'missing'),
      note: `${worker} is adding ${them} now. You do not have to do anything. ${again}`,
    };
  }
  return state === 'stopped' ? { title: 'The check stopped', note: why } : doneWords(check, worker);
}

const STATE_WORDS: Record<Wish['state'], string> = {
  open: 'not checked yet',
  ok: 'it is there',
  missing: 'missing',
  unsure: 'could not be checked',
  left: 'left out',
};
export const stateInWords = ({ state }: Wish) => STATE_WORDS[state];
export const captionOf = (wish: Wish) => wish.saw || startOfSentence(stateInWords(wish));
