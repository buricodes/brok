import { lookOf, modelOf, type MascotName } from '@shared/faces/index.ts';
import type { ChatBot } from '../chat.ts';

const LINES: Record<MascotName, readonly string[]> = {
  orb: ['Now, where were we?', 'I know this one. Give me a second.', 'Let me find my notes.'],
  star: ['Dusting off our chat.', 'One moment. I like an entrance.', 'Fetching the good bits first.'],
  robot: ['Beep. Finding our chat.', 'My filing is excellent. My legs are short.', 'Boop. Still looking.'],
  hood: [
    'I had my eye on this a moment ago.',
    'One eye, so I read one line at a time.',
    'Looking. It is what I do.',
  ],
  sprout: [
    'Digging this up for you.',
    'Give me a moment to grow into it.',
    'It is in here somewhere. Roots too.',
  ],
  planet: [
    'Just coming round again.',
    'Our chat is in orbit. Catching it.',
    'I left it on the other side of my ring.',
  ],
  pair: ['You take that half, I take this one.', 'We are both looking.', 'Two heads, one chat.'],
  moon: [
    'Pulling it in, like the tide.',
    'One moment. I was half asleep.',
    'It was dark in there. Found the light.',
  ],
  flame: ['Warming up our chat.', 'I will be quick. I burn easily.', 'Careful, this one is still warm.'],
  cloud: ['Floating over to get it.', 'It is up here with me somewhere.', 'Drifting back with our chat.'],
  jellyfish: ['Swimming over with it.', 'So many arms, only one chat.', 'Going with the flow. Nearly there.'],
  turtle: [
    'On my way. Turtles pack light.',
    'Slow and steady gets your chat.',
    'Nearly there. Mind the shell.',
  ],
  dragon: [
    'I kept this one with my treasure.',
    'Guarding it was easy. Finding it is not.',
    'No fire near the paper. Promise.',
  ],
};
const FOR_A_ROOM = ['Getting everyone together.', 'Who had the notes?', 'Find your seats, please.'];
const FOR_A_PICTURE = ['Now, where were we?', 'Let me find my notes.', 'I will have it in a second.'];

const turns = new Map<string, number>();

function linesOf(bot: ChatBot, mainBot: string) {
  if (bot.isRoom) return FOR_A_ROOM;
  if (bot.avatarUrl) return FOR_A_PICTURE;
  return LINES[modelOf(lookOf(bot, mainBot).shape)];
}

export function nextLine(bot: ChatBot, mainBot: string) {
  const lines = linesOf(bot, mainBot);
  const turn = turns.get(bot.id) ?? 0;
  turns.set(bot.id, turn + 1);
  return lines[turn % lines.length] ?? '';
}
