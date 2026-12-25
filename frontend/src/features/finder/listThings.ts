import type { Said } from '@shared/finder.ts';
import { rankThings, wordsIn } from './ranking.ts';
import type { Around, FinderActions, Thing } from './things.ts';

const FIRST_THINGS = ['New Bot', 'Start a meeting', 'Tasks', 'Inbox', 'Weekly limit'];
const FIRST_BOTS = 3;
const LONG_QUESTION = 12;

interface Found {
  typed: string;
  around: Around;
  said: Said[];
}

export function listThings({ typed, around, said }: Found, actions: FinderActions): Thing[] {
  const words = wordsIn(typed);
  if (!words.length) return firstThings(around);
  const list = rankThings(
    around.things,
    words,
    said.map(one => saidThing(one, actions)),
  );
  const question = typed.trim();
  if (list.length && question.length <= LONG_QUESTION) return list;
  const ask: Thing = {
    group: 'Ask',
    name: `Ask ${around.mainName}: ${question}`,
    icon: 'said',
    isPlain: true,
    run: () => actions.onAsk(question),
  };
  return [...list, ask];
}

const firstThings = ({ things, chatWith }: Around) => [
  ...things.filter(({ bot }) => bot && bot.id !== chatWith).slice(0, FIRST_BOTS),
  ...FIRST_THINGS.flatMap(name => things.find(thing => !thing.bot && thing.name === name) ?? []),
];

function saidThing(said: Said, { nameOf, onJump }: FinderActions): Thing {
  const day = new Date(said.timestampMs).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return {
    group: 'Said in a chat',
    name: said.snippet.replace(/\s+/g, ' ').replace(/[*_`#]/g, ''),
    note: `${nameOf(said.agentId) || 'Bot'}, ${day}`,
    icon: 'said',
    run: () => onJump(said),
  };
}
