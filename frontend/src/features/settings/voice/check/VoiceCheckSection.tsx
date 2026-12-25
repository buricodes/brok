import { ScreenReaderStatus } from '@/components/ScreenReaderStatus.tsx';
import { LINE } from './line.ts';
import { describe } from './results.ts';
import type { Sound } from './sound.ts';
import { SoundSwitches } from './SoundSwitches.tsx';
import { Stage } from './Stage.tsx';
import { Talk } from './Talk.tsx';
import type { FaceLook } from './threads/Threads.tsx';
import { useVoiceCheck } from './useVoiceCheck.ts';
import type { CheckState } from './VoiceCheck.ts';

interface VoiceCheckSectionProps {
  face: FaceLook;
  onGoTo: (page: string) => void;
  onProblem: (message: string) => void;
}

function spokenFor({ step, result, isAllowed }: CheckState, sound: Sound | null) {
  if (step === 'live') return `Read this out loud: ${LINE.join(' ')}`;
  if (step === 'reply') return 'Brok is answering';
  if (!result || !sound) return '';
  const { title, text } = describe(result, { sound, isAllowed });
  return `${title}. ${text}`;
}

export function VoiceCheckSection({ face, onGoTo, onProblem }: VoiceCheckSectionProps) {
  const { check, threads, state, sound } = useVoiceCheck({ onGoTo, onProblem });
  return (
    <div className="mt-22">
      <Stage check={check} state={state} sound={sound} threads={threads} face={face} />
      <Talk check={check} state={state} sound={sound} />
      <ScreenReaderStatus>{spokenFor(state, sound)}</ScreenReaderStatus>
      {sound && <SoundSwitches check={check} saved={sound.saved} />}
    </div>
  );
}
