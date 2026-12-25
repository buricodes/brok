import { useEffect, useRef, useState } from 'react';
import { playSpeech, type Playback } from '@/lib/sound/playSpeech.ts';
import { prepareSpeech } from '@/lib/sound/speech.ts';

const SAMPLE =
  "Hello, it's Brok. Your morning looks clear until ten, so I left the notes from yesterday on your desk.";

export function useVoiceSample(onProblem: (message: string) => void) {
  const playback = useRef<Playback>(null);
  const [playing, setPlaying] = useState('');
  useEffect(() => () => playback.current?.stop(), []);

  function stop() {
    playback.current?.stop();
    playback.current = null;
    setPlaying('');
  }
  async function toggle(voice: string) {
    stop();
    if (playing === voice) return;
    const speech = prepareSpeech(SAMPLE, { voice });
    const mine = (playback.current = playSpeech(speech));
    setPlaying(voice);
    await mine.ended;
    if (playback.current === mine) stop();
    if (speech.hasFailed) onProblem('That voice could not be played just now');
  }
  return { playing, toggle };
}
