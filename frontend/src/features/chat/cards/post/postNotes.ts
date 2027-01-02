import type { PostItem } from '@shared/postCard.ts';
import type { ChatBot } from '../../chat.ts';
import { excessOf } from './postLength.ts';
import type { PostState } from './postStates.ts';
import type { PressName } from './usePost.ts';
import { ageOf, isOldPost, kindOf, shortNumber, timePhrase } from './postWords.ts';
import { clockOf } from '@/lib/times.ts';

export interface NoteButton {
  press: PressName | 'box';
  words: string;
  look?: 'primary' | 'link';
  isOff?: boolean;
}

export interface PostNote {
  id: string;
  title: string;
  words: string;
  hasTick?: boolean;
  isWorking?: boolean;
  buttons: NoteButton[];
}

interface Situation {
  bot: ChatBot;
  state: PostState;
  isList: boolean;
}

const USUAL_CHECK = 'X wants to know it is you.';
const SKIP: NoteButton = { press: 'skip', words: 'Skip', look: 'link' };
const COMPUTER: NoteButton = { press: 'box', words: 'Open its computer', look: 'primary' };

function turnOnNote({ bot: { name }, state, isList }: Situation): PostNote {
  const notNow: NoteButton[] = state.isNotNow ? [] : [{ press: 'no', words: 'Not now' }];
  return {
    id: 'on',
    title: `Turn on posting for ${name}?`,
    words: `With this on, Brok can post what you approve from ${name}’s browser, one press at a time. Nothing else goes out.`,
    buttons: [
      { press: 'on', words: 'Turn on', look: 'primary' },
      ...(isList ? [{ press: 'skip', words: 'Skip' } as const] : notNow),
    ],
  };
}

const tooLongNote = (excess: number, isShortening: boolean): PostNote => ({
  id: 'long',
  title: `${excess} ${excess === 1 ? 'character' : 'characters'} too many`,
  words: 'X allows 280 without Premium. Brok can shorten it and keep the joke.',
  buttons: [
    { press: 'short', words: isShortening ? 'Shortening' : 'Shorten it', isOff: isShortening },
    { press: 'long', words: 'I have Premium', look: 'link' },
  ],
});

function faultNote(item: PostItem, { name, postName }: ChatBot): PostNote | null {
  const { why = '', text = '' } = item.fault ?? {};
  switch (why) {
    case 'gone':
    case 'closed':
      return {
        id: 'gone',
        title: `Your ${kindOf(item)} did not go out`,
        words: `${text} Your words are kept.`,
        buttons: [
          { press: 'alone', words: 'Post it on its own' },
          { press: 'copy', words: 'Copy', look: 'link' },
          SKIP,
        ],
      };
    case 'out':
      return {
        id: 'out',
        title: 'You are signed out of X',
        words: `Sign in once on ${name}’s computer. Your ${kindOf(item)} waits here.`,
        buttons: [COMPUTER, { press: 'again', words: 'I am signed in', look: 'link' }],
      };
    case 'check':
      return {
        id: 'check',
        title: 'X wants to know it is you',
        words: `${text && text !== USUAL_CHECK ? `X said: ${text} ` : ''}Brok stopped and will not try again by itself.`,
        buttons: [COMPUTER, { press: 'again', words: 'It is sorted', look: 'link' }],
      };
    case 'who':
      return {
        id: 'who',
        title: 'X is on another account',
        words: `${text} Check which one you want.`,
        buttons: [
          { press: 'box', words: 'Open its computer' },
          { press: 'again', words: `Use @${postName}`, look: 'link' },
        ],
      };
    default:
      return null;
  }
}

export function openNote(item: PostItem, situation: Situation): PostNote | null {
  const { bot, state } = situation;
  if (!bot.mayPost) return turnOnNote(situation);
  const excess = excessOf(item, bot.writesLong);
  if (excess) return tooLongNote(excess, state.isShortening);
  const fault = state.isPastFault ? null : faultNote(item, bot);
  if (fault || !item.to || !isOldPost(item)) return fault;
  return {
    id: 'old',
    title: `This post is ${ageOf(item.to.at)} old`,
    words: 'A reply now reaches fewer people.',
    buttons: [{ press: 'anyway', words: 'Post anyway' }, SKIP],
  };
}

function plannedNote({ at = 0, planned, to }: PostItem): PostNote {
  const why = planned ? '' : 'Brok leaves a few minutes between posts. ';
  const check = to ? 'Brok checks first that the post is still up. ' : '';
  return {
    id: 'later',
    title: `Goes out ${timePhrase(at)}`,
    words: `${why}${check}Brok has to be running.`,
    buttons: [{ press: 'undo', words: 'Change it' }],
  };
}

function numbersOf({ stats }: PostItem) {
  if (!stats || stats.none) return '';
  const { views } = stats;
  const likes = stats.likes ?? 0;
  const seen = views == null ? '' : `${shortNumber(views)} ${views === 1 ? 'view' : 'views'} and `;
  return `${seen}${shortNumber(likes)} ${likes === 1 ? 'like' : 'likes'}`;
}

function postedNote(item: PostItem, name: string): PostNote {
  const { stats, postedAt = 0 } = item;
  const see: NoteButton = { press: 'see', words: 'Open on X' };
  if (stats?.gone)
    return {
      id: 'posted',
      title: `Your ${kindOf(item)} is no longer on X`,
      words: 'It was deleted, or X took it down.',
      hasTick: true,
      buttons: [],
    };
  const numbers = numbersOf(item);
  const waiting = stats?.none
    ? `At ${clockOf(postedAt)}.`
    : `${name} looks again in an hour and tells you how it did.`;
  return {
    id: 'posted',
    title: stats?.well ? `Your ${kindOf(item)} did well` : 'Posted',
    words: numbers ? `${numbers} after an hour. ${name} keeps this in mind for the next one.` : waiting,
    hasTick: true,
    buttons: [see],
  };
}

export function closedNote(item: PostItem, name: string): PostNote {
  const text = item.fault?.text ?? '';
  if (item.status === 'later') return plannedNote(item);
  if (item.status === 'posting')
    return {
      id: 'going',
      isWorking: true,
      title: item.sending ? 'Posting' : 'Writing it on X',
      words: `${name}’s browser is doing this now.`,
      buttons: [],
    };
  if (item.status === 'skipped')
    return { id: 'skipped', title: 'Skipped', words: `${name} keeps this in mind.`, buttons: [] };
  if (item.status === 'unsure')
    return {
      id: 'unsure',
      title: 'Not sure it went out',
      words: `${text} Have a look first, so it is not posted twice.`,
      buttons: [
        { press: 'mine', words: 'Check on X' },
        { press: 'undo', words: 'Post again', look: 'link' },
      ],
    };
  if (item.fault?.why === 'part')
    return {
      id: 'part',
      title: 'Your thread stopped halfway',
      words: text,
      buttons: [
        { press: 'see', words: 'Open on X' },
        { press: 'copy', words: 'Copy the words', look: 'link' },
      ],
    };
  return postedNote(item, name);
}
