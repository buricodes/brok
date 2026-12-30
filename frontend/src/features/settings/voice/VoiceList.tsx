import type { VoiceStatus } from '@shared/voice.ts';
import { ProblemNote } from '@/components/ProblemNote.tsx';
import { TextButton } from '@/components/TextButton.tsx';
import { useKeptState } from '@/lib/useKeptState.ts';
import { useVoiceSample } from './useVoiceSample.ts';
import { useChooseVoice, useVoices, voiceInUse } from './useVoices.ts';
import { WaitingVoices } from './WaitingVoice.tsx';
import { VoiceRow } from './VoiceRow.tsx';

const FIRST_VOICES = 4;

interface VoiceListProps {
  status: VoiceStatus;
  onProblem: (message: string) => void;
}

export function VoiceList({ status, onProblem }: VoiceListProps) {
  const { data, error } = useVoices();
  const [isWhole, setIsWhole] = useKeptState('voice.all', false);
  const { playing, toggle } = useVoiceSample(onProblem);
  const chooseVoice = useChooseVoice(onProblem);
  if (!data) {
    if (error) return <ProblemNote message={error.message} />;
    return <WaitingVoices />;
  }
  const { voices } = data;
  const inUse = voiceInUse(status);
  const inUseFirst = voices.toSorted((a, b) => Number(b.id === inUse) - Number(a.id === inUse));
  const shown = isWhole ? voices : inUseFirst.slice(0, FIRST_VOICES);
  return (
    <>
      {shown.map(voice => (
        <VoiceRow
          key={voice.id}
          voice={voice}
          isInUse={voice.id === inUse}
          isPlaying={voice.id === playing}
          onToggle={() => void toggle(voice.id)}
          onUse={() => chooseVoice(voice.id)}
        />
      ))}
      {voices.length > FIRST_VOICES && (
        <TextButton onClick={() => setIsWhole(!isWhole)} className="mt-8">
          {isWhole ? 'Show fewer' : `Show all ${voices.length} voices`}
        </TextButton>
      )}
    </>
  );
}
