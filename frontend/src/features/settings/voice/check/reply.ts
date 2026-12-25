import { playSpeech } from '@/lib/sound/playSpeech.ts';
import { prepareSpeech } from '@/lib/sound/speech.ts';
import { wait } from '@/lib/wait.ts';
import { REPLY, REPLY_WORDS } from './line.ts';
import { levelOf } from './Meters.ts';

const LONGEST_MS = 15_000;
const RAISE = 7;

export interface Reply {
  level: () => number;
  ended: Promise<boolean>;
}

export function playReply(run: AbortSignal, onSaid: (words: number) => void): Reply {
  const context = new AudioContext();
  const listener = context.createAnalyser();
  listener.connect(context.destination);
  const samples = new Float32Array(listener.fftSize);
  const speech = prepareSpeech(REPLY);
  const playback = playSpeech(speech, {
    context,
    output: listener,
    onProgress: share => onSaid(Math.min(REPLY_WORDS.length, Math.floor(share * REPLY_WORDS.length) + 1)),
  });
  run.addEventListener('abort', () => {
    playback.stop();
    context.close().catch(() => {});
  });
  return {
    level() {
      listener.getFloatTimeDomainData(samples);
      return Math.min(1, levelOf(samples) * RAISE);
    },
    ended: Promise.race([playback.ended, wait(LONGEST_MS)]).then(() => speech.parts.length > 0),
  };
}
