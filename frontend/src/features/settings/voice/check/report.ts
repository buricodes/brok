import { labelOf } from './deviceLooks.tsx';
import { LINE } from './line.ts';
import type { HeardByMic } from './Meters.ts';
import type { Result } from './results.ts';
import { inUse, type Device, type Side, type Sound } from './sound.ts';

interface ReportFacts {
  result: Result;
  title: string;
  words: number;
  sound: Sound;
  heard: HeardByMic;
}

const yesNo = (is: boolean | undefined) => (is ? 'yes' : 'no');

export function reportOf({ result, title, words, sound, heard }: ReportFacts) {
  const { saved, mic, speaker } = sound;
  function describe(device: Device, side: Side) {
    const { name, level, isInUse, isUsual } = device;
    const sounds = side === 'mic' ? heard.get(name) : undefined;
    return [
      `- ${name} (${labelOf(device, side)})`,
      level !== null && `${level}%`,
      isInUse && 'in use',
      isUsual && 'system default',
      sounds && `loudest sound ${sounds.peak.toFixed(4)}`,
    ]
      .filter(Boolean)
      .join(', ');
  }
  return [
    `Brok voice report, ${result.at.toLocaleString('en-GB')}`,
    `Result: ${result.code}. ${title}`,
    `Words caught: ${words} of ${LINE.length}`,
    `Speaks into: ${inUse(mic)?.name ?? 'nothing'}`,
    `Brok speaks from: ${inUse(speaker)?.name ?? 'nothing'}`,
    `Switches with the computer: ${yesNo(saved.follow)}. Cuts out noise: ${yesNo(saved.quiet)}`,
    `Can write words down: ${yesNo(saved.writes)}. Can speak: ${yesNo(saved.talks)}`,
    'Microphones:',
    ...mic.map(device => describe(device, 'mic')),
    'Speakers:',
    ...speaker.map(device => describe(device, 'speaker')),
    navigator.userAgent,
  ].join('\n');
}
