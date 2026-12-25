import { useRef } from 'react';
import { DeviceList } from './DeviceList.tsx';
import { LevelSlider } from './LevelSlider.tsx';
import type { Side, Sound } from './sound.ts';
import { heightOf } from './stageLayout.ts';
import type { ThreadsSource } from './threads/animateThreads.ts';
import { Threads, type FaceLook } from './threads/Threads.tsx';
import { useDeviceDrag } from './useDeviceDrag.ts';
import { useVoiceRings } from './useVoiceRings.ts';
import type { CheckState, VoiceCheck } from './VoiceCheck.ts';

const SIDES: Side[] = ['mic', 'speaker'];
const SPACE_BELOW = 60;
const LEVELS_BELOW = 32;
const QUESTION_ABOVE = 100;

interface StageProps {
  check: VoiceCheck;
  state: CheckState;
  sound: Sound | null;
  threads: ThreadsSource;
  face: FaceLook;
}

export function Stage({ check, state: { result }, sound, threads, face }: StageProps) {
  const stage = useRef<HTMLDivElement>(null);
  const drag = useDeviceDrag({ sound, stage, drags: threads.drags, onChoose: check.choose });
  useVoiceRings(stage, check);
  const height = heightOf(sound);
  const isKeyWrong = result?.code === 'key' || result?.code === 'refused';
  return (
    <div
      ref={stage}
      role="group"
      aria-label="Microphone and speaker"
      className="relative"
      style={{ height: height + SPACE_BELOW }}
    >
      <Threads face={face} source={threads} />
      {SIDES.map(side => (
        <DeviceList
          key={side}
          side={side}
          sound={sound}
          result={result}
          drag={drag}
          onChoose={check.choose}
        />
      ))}
      {SIDES.map(side => (
        <LevelSlider
          key={side}
          side={side}
          sound={sound}
          top={height + LEVELS_BELOW}
          onSlide={level => check.devices.slide(side, level)}
          onChange={level => check.setLevel(side, level)}
        />
      ))}
      {isKeyWrong && <QuestionMark top={height / 2 - QUESTION_ABOVE} />}
    </div>
  );
}

function QuestionMark({ top }: { top: number }) {
  return (
    <span
      aria-hidden="true"
      className="absolute left-1/2 ms-46 animate-wonder text-question font-bold text-pink-soft"
      style={{ top }}
    >
      ?
    </span>
  );
}
