import { aimAtSpeaker } from '@/lib/sound/speakerDevice.ts';
import { isMeetingLive } from '../state/viewOf.ts';
import { notch } from '../state/NotchStore.ts';

interface Tone {
  note: number;
  at: number;
  seconds: number;
}
const tone = (note: number, at: number, seconds: number): Tone => ({ note, at, seconds });

const CUES = {
  listen: [tone(79, 0, 0.07), tone(86, 0.075, 0.11)],
  needs: [tone(88, 0, 0.06), tone(88, 0.13, 0.09)],
  done: [tone(84, 0, 0.09), tone(88, 0.09, 0.09), tone(91, 0.18, 0.22)],
  start: [tone(67, 0, 0.1), tone(74, 0.1, 0.16)],
  card: [tone(93, 0, 0.08)],
};
export type Cue = keyof typeof CUES;

const VOICES = [
  { type: 'sine', times: 1, level: 1 },
  { type: 'triangle', times: 2, level: 0.18 },
] as const;
const LOUDNESS = 0.05;
const QUIET_BETWEEN_MS = 1500;

let isOn = true;
let context: AudioContext | null = null;
const lastAt = new Map<Cue, number>();

export const setSounds = (on: boolean) => {
  isOn = on;
};
export const isCue = (name: string): name is Cue => Object.hasOwn(CUES, name);

const pitchOf = (note: number) => 440 * 2 ** ((note - 69) / 12);

function playTone(audio: AudioContext, output: AudioNode, { note, at, seconds }: Tone) {
  const start = audio.currentTime + 0.02 + at;
  const end = start + seconds;
  for (const { type, times, level } of VOICES) {
    const source = audio.createOscillator();
    const volume = audio.createGain();
    source.type = type;
    source.frequency.value = pitchOf(note) * times;
    volume.gain.setValueAtTime(0, start);
    volume.gain.linearRampToValueAtTime(level, start + 0.008);
    volume.gain.exponentialRampToValueAtTime(0.0001, end + 0.12);
    source.connect(volume).connect(output);
    source.start(start);
    source.stop(end + 0.15);
  }
}

function isTimeFor(cue: Cue) {
  const { phase, isDictating } = notch.state;
  if (!isOn || phase === 'listening' || isDictating) return false;
  if (isMeetingLive(notch.state) && cue !== 'listen') return false;
  return Date.now() - (lastAt.get(cue) ?? 0) >= QUIET_BETWEEN_MS;
}

export function playCue(cue: Cue) {
  if (!isTimeFor(cue)) return;
  lastAt.set(cue, Date.now());
  context ??= new AudioContext();
  void aimAtSpeaker(context);
  const output = context.createGain();
  output.gain.value = LOUDNESS;
  output.connect(context.destination);
  for (const each of CUES[cue]) playTone(context, output, each);
}
