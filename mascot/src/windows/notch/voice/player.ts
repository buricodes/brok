import { playSpeech, type Playback } from '@/lib/sound/playSpeech.ts';
import type { Speech } from '@/lib/sound/speech.ts';
import { notch } from '../state/NotchStore.ts';
import { showLoudness } from './loudness.ts';

const LOUDEST = 85;

let playing: Playback | null = null;

let meter: { context: AudioContext; analyser: AnalyserNode; levels: Uint8Array<ArrayBuffer> } | null = null;

export const isSoundPlaying = () => !!playing;
export function stopSound() {
  playing?.stop();
}

function openMeter() {
  if (meter) return meter;
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 256;
  analyser.connect(context.destination);
  meter = { context, analyser, levels: new Uint8Array(analyser.frequencyBinCount) };
  return meter;
}

function followWords(share: number) {
  const { spoken } = notch.state;
  const { words } = spoken;
  if (!words.length) return;
  const at = Math.min(words.length - 1, Math.floor(share * words.length));
  if (at !== spoken.at) notch.change({ spoken: { ...spoken, at } });
}

function followLoudness({ analyser, levels }: NonNullable<typeof meter>) {
  let frame = 0;
  const look = () => {
    analyser.getByteFrequencyData(levels);
    const mean = levels.reduce((sum, level) => sum + level, 0) / levels.length;
    showLoudness(Math.min(1, mean / LOUDEST));
    frame = requestAnimationFrame(look);
  };
  look();
  return () => {
    cancelAnimationFrame(frame);
    showLoudness(0);
  };
}

export async function play(speech: Speech) {
  const { context, analyser, levels } = openMeter();
  const mine = playSpeech(speech, { context, output: analyser, onProgress: followWords });
  playing = mine;
  const stopFollowing = followLoudness({ context, analyser, levels });
  await mine.ended;
  stopFollowing();
  if (playing === mine) playing = null;
}
