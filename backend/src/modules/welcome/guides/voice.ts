import * as Platform from '../../../lib/platform.ts';
import { Keys } from '../../accounts/index.ts';
import { KEPT } from '../here.ts';
import type { Plan } from '../types.ts';

const keepVoiceKey = (value: string) =>
  Keys.add(value, 'deepgram').catch((error: Error) => {
    if (!/did not accept/.test(error.message)) throw new Error(error.message);
    throw new Error('Deepgram did not accept that key. Copy it again and paste it here.');
  });

export const voice: Plan = {
  auto: [
    'Open Deepgram for you',
    { you: 'Make a key there and paste it here', btn: 'Save key', key: 'Deepgram key' },
    'Check that it works',
  ],
  hand: ['Go to console.deepgram.com and make an account', 'Create a key and paste it here'],
  key: 'Deepgram key',
  note: KEPT,
  async run(guide) {
    Platform.open('https://console.deepgram.com');
    await guide.saved(1, keepVoiceKey);
  },
  save: value => keepVoiceKey(value),
};
