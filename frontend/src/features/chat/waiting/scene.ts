import type { MascotMood } from '@/lib/mascots/index.ts';

export const LETTER_MS = 26;
const AFTER_TALKING_MS = 60;
const FIRST_THOUGHT_AT = 140;
const FIRST_LINE_AT = 620;
const THINKS_AGAIN_AFTER = 1300;
const SPEAKS_AGAIN_AFTER = 2000;
const LATE_AT = 6250;

const LATE_LINE = 'This is taking longer than it should.';
const FAILED_LINE = 'I could not get this chat.';

export interface Moment {
  mood: MascotMood;
  bubble: 'none' | 'dots' | 'words';
  words: string;
  canTryAgain: boolean;
}
export interface Step {
  at: number;
  moment: Moment;
}

export const QUIET: Moment = { mood: 'thinking', bubble: 'none', words: '', canTryAgain: false };
const DOTS: Moment = { ...QUIET, bubble: 'dots' };

const timeToSay = (words: string) => words.length * LETTER_MS + AFTER_TALKING_MS;

function say(at: number, words: string, after: Partial<Moment> = {}): Step[] {
  const spoken: Moment = { mood: 'talking', bubble: 'words', words, canTryAgain: false };
  return [
    { at, moment: spoken },
    { at: at + timeToSay(words), moment: { ...spoken, mood: 'thinking', ...after } },
  ];
}

const STUCK: Partial<Moment> = { mood: 'stuck', canTryAgain: true };

export const failedScene = () => say(0, FAILED_LINE, STUCK);

export function waitingScene(first: string, second: string): Step[] {
  const quietAt = FIRST_LINE_AT + timeToSay(first);
  return [
    { at: FIRST_THOUGHT_AT, moment: DOTS },
    ...say(FIRST_LINE_AT, first),
    { at: quietAt + THINKS_AGAIN_AFTER, moment: DOTS },
    ...say(quietAt + SPEAKS_AGAIN_AFTER, second),
    ...say(LATE_AT, LATE_LINE, STUCK),
  ];
}
