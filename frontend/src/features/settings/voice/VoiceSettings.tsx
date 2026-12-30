import type { VoiceStatus } from '@shared/voice.ts';
import { Button } from '@/components/Button.tsx';
import { Logo } from '@/components/Logo.tsx';
import { TextButton } from '@/components/TextButton.tsx';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsPage } from '../SettingsPage.tsx';
import { SettingsSection } from '../SettingsSection.tsx';
import type { FaceLook } from './check/threads/Threads.tsx';
import { VoiceCheckSection } from './check/VoiceCheckSection.tsx';
import { DictationSection } from './DictationSection.tsx';
import { SpeedRow } from './SpeedRow.tsx';
import { isFastVoice, USUAL_SPEED, useChangeSpeed, useVoiceStatus, voiceInUse } from './useVoices.ts';
import { WaitingVoice } from './WaitingVoice.tsx';
import { VoiceList } from './VoiceList.tsx';

export interface VoiceSettingsProps {
  face: FaceLook;
  onGoTo: (page: string) => void;
  onProblem: (message: string) => void;
}
interface PartProps extends Omit<VoiceSettingsProps, 'face'> {
  status: VoiceStatus;
}

export function VoiceSettings({ face, onGoTo, onProblem }: VoiceSettingsProps) {
  const { data: status, error } = useVoiceStatus();
  return (
    <SettingsPage title="Voice" description="How Brok hears you, sounds, and writes what you say.">
      <VoiceCheckSection face={face} onGoTo={onGoTo} onProblem={onProblem} />
      {!status && !error && <WaitingVoice />}
      {status && (
        <>
          <BroksVoice status={status} onGoTo={onGoTo} onProblem={onProblem} />
          <DictationSection onProblem={onProblem} />
          <SettingsSection title="Who listens">
            <SettingRow
              title="Deepgram"
              note={status.voice.deepgram ? 'Live words as you speak. Your key is saved.' : 'Needs a key'}
              picture={<Logo name="Deepgram" />}
            >
              <TextButton onClick={() => onGoTo('keys')}>Manage key</TextButton>
            </SettingRow>
          </SettingsSection>
        </>
      )}
    </SettingsPage>
  );
}

function BroksVoice({ status, onGoTo, onProblem }: PartProps) {
  const changeSpeed = useChangeSpeed(onProblem);
  return (
    <SettingsSection title="Brok's voice">
      <div className="mt-4">
        {status.voice.deepgram ? (
          <>
            <VoiceList status={status} onProblem={onProblem} />
            <SpeedRow
              saved={status.voice.speed ?? USUAL_SPEED}
              canChange={isFastVoice(voiceInUse(status))}
              onSave={changeSpeed}
            />
          </>
        ) : (
          <SettingRow title="Brok has no voice yet" note="Add a Deepgram key and Brok can listen and speak">
            <Button look="primary" onClick={() => onGoTo('keys')}>
              Add a key
            </Button>
          </SettingRow>
        )}
      </div>
    </SettingsSection>
  );
}
