import type { ItemId } from '@shared/welcome.ts';
import { isReady, type WelcomeState } from '../desk/state.ts';

interface ItemWords {
  name: string;
  about: string;
  icon: string;
  title: string;
  text: string;
}

export const ITEM_WORDS: Record<ItemId, ItemWords> = {
  brain: {
    name: 'A way to think',
    about: 'Claude, a key, or a model of its own',
    icon: 'M15 5v20M15 8c-3-4-9-2-8 2-4 1-4 6-1 8-1 5 5 8 9 5M15 8c3-4 9-2 8 2 4 1 4 6 1 8 1 5-5 8-9 5',
    title: 'Pick what your Bots think with',
    text: 'You can change this later, even for each Bot.',
  },
  docker: {
    name: 'Their own computers',
    about: 'Docker',
    icon: 'M4 6h22v14H4zM11 25h8M15 20v5',
    title: 'Give every Bot its own screen',
    text: 'With Docker, each Bot gets a small computer and a browser of its own. It can work there while you carry on with yours, and you can look in or take over.',
  },
  voice: {
    name: 'Ears and a voice',
    about: 'A Deepgram key',
    icon: 'M15 4a4 4 0 0 1 4 4v6a4 4 0 0 1-8 0V8a4 4 0 0 1 4-4zM7 14a8 8 0 0 0 16 0M15 22v4',
    title: 'Talk, and hear an answer',
    text: 'Speak to Brok, have replies read out, dictate into any app and get notes from your meetings.',
  },
  mac: {
    name: 'A hand on your Mac',
    about: 'Three permissions',
    icon: 'M7 5l16 8-7 2-3 7z',
    title: 'Let Brok help on your screen',
    text: 'Brok can see what you mean, click and type for you, and take dictation. It asks before it sends, buys or deletes anything.',
  },
  notes: {
    name: 'Getting to know you',
    about: 'A short chat, or your notes',
    icon: 'M8 4h10l5 5v17H8zM18 4v5h5M12 15h7M12 20h5',
    title: 'Let Brok get to know you',
    text: 'Then you explain less. Brok can ask you a few short questions, or read notes you already keep.',
  },
  email: {
    name: 'Your email',
    about: 'Gmail, iCloud, Outlook and others',
    icon: 'M4 7h22v16H4zM4 8l11 9 11-9',
    title: 'Wake up to a sorted inbox',
    text: 'Your Bots read new mail, tell you what needs an answer and write the drafts. You press send.',
  },
};

export type ItemLook = 'quiet' | 'done' | 'waiting' | 'needed';

export function statusOf(state: WelcomeState, id: ItemId): [words: string, look: ItemLook] {
  const item = state.welcome.items[id];
  if (item?.job?.state === 'run') return ['Working', 'quiet'];
  if (item?.job?.state === 'you') return ['Your turn', 'waiting'];
  if (item?.job?.state === 'error') return ['Try again', 'waiting'];
  if (id === 'notes' && state.wantsInterview && !item?.ready) return ['At the end', 'done'];
  if (isReady(state, id)) return ['Ready', 'done'];
  if (id === 'brain') return ['Needed', 'needed'];
  return [state.later[id] ? 'Later' : 'Optional', 'quiet'];
}

const BILLION = 1e9;
const MILLION = 1e6;

export const sizeInWords = (bytes: number) =>
  bytes >= BILLION ? `${(bytes / BILLION).toFixed(1)} GB` : `${Math.round(bytes / MILLION)} MB`;
