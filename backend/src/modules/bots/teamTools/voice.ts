import * as Config from '../../../config/config.ts';
import type { BotTool } from '../../tools/index.ts';
import * as DictationLanguage from '../../voice/dictationLanguage.ts';
import { onlyLead } from './shared.ts';
import { text } from '../../../lib/toolInput.ts';

interface SpeedWish {
  change?: string;
  speed?: number;
}

const NORMAL_SPEED = 1.1;
const SLOWEST = 0.8;
const FASTEST = 1.4;
const STEPS: Record<string, number> = {
  slower: -0.1,
  'much slower': -0.25,
  faster: 0.1,
  'much faster': 0.25,
};

function chooseLanguage({ language }: { language: string }) {
  const { switched, message } = DictationLanguage.pick(language);
  return switched
    ? message
    : `Brok cannot dictate in ${language}. Supported: ${DictationLanguage.supported.join(', ')}.`;
}

function wantedSpeed({ change, speed }: SpeedWish, now: number) {
  if (Number.isFinite(speed)) return speed!;
  return change === 'normal' ? NORMAL_SPEED : now + (STEPS[change!] ?? 0);
}
function speedInWords(speed: number) {
  if (speed >= FASTEST) return 'as fast as it goes';
  return speed <= SLOWEST ? 'as slow as it goes' : `at ${speed}`;
}
function changeSpeed(wish: SpeedWish) {
  const before = Number(Config.get().deepgramSpeed ?? NORMAL_SPEED);
  const possible = Math.min(FASTEST, Math.max(SLOWEST, wantedSpeed(wish, before)));
  const speed = Math.round(possible * 100) / 100;
  if (speed === before) return `Not changed, it is already ${speedInWords(before)}.`;
  Config.set({ deepgramSpeed: speed });
  return `The voice now speaks at ${speed} (it was ${before}). The user can also set it in Settings, Voice.`;
}

export const setDictationLanguage: BotTool = {
  name: 'set_dictation_language',
  description:
    'Choose the language the user\'s dictation is typed in. They hold Option and speak English, and Brok types it in that language in any app, until it is set back to English. Use it whenever the user says they want to dictate, type or write in another language from now on, or that what they say should be converted into it (for example "I will dictate in Chinese now"), and when they want to go back to normal or English. It only changes dictation: keep talking to the user in English. If they did not name a language, ask which one. Afterwards tell them in one short sentence to hold Option and speak English. Not for translating one piece of text.',
  inputSchema: {
    type: 'object',
    required: ['language'],
    properties: { language: text('Language name in English, for example Chinese; English turns it off') },
  },
  run: onlyLead(chooseLanguage),
};

export const setVoiceSpeed: BotTool = {
  name: 'set_voice_speed',
  description:
    'Change how fast your spoken voice talks, when the user asks (“talk slower”, “a bit faster”, “normal speed”). Give change for a step from where it is now, or speed for an exact value. Then answer in one short sentence, so they hear the new speed.',
  inputSchema: {
    type: 'object',
    properties: {
      change: { type: 'string', enum: ['slower', 'much slower', 'faster', 'much faster', 'normal'] },
      speed: {
        type: 'number',
        description: '0.8 (slowest) to 1.4 (fastest), 1 is the natural speed of the voice',
      },
    },
  },
  run: onlyLead(changeSpeed),
};
