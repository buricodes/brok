import { prepareSpeech } from '@/lib/sound/speech.ts';
import { enter, rest } from '../state/phase.ts';
import { forSpeech } from '../talk/words.ts';
import { speakFirst } from '../voice/lane.ts';
import { play, stopSound } from '../voice/player.ts';
import { talk } from './talk.ts';

const LONGEST = 8000;

export function stopReadingAloud() {
  talk.isReadingAloud = false;
  stopSound();
}
export function readAloud(text: string) {
  if (!text.trim()) return;
  if (talk.isReadingAloud) stopReadingAloud();
  const speech = prepareSpeech(forSpeech(text, LONGEST));
  void speakFirst(async () => {
    talk.isReadingAloud = true;
    enter('speaking', 'Reading aloud. Click to stop.');
    await play(speech);
    talk.isReadingAloud = false;
    rest();
  });
}
