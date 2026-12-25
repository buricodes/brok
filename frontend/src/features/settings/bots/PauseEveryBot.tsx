import { Button } from '@/components/Button.tsx';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';

interface PauseEveryBotProps {
  isPaused: boolean;
  onChange: (isPaused: boolean) => void;
}

export function PauseEveryBot({ isPaused, onChange }: PauseEveryBotProps) {
  return (
    <SettingsSection title="All of them">
      <SettingRow
        title={isPaused ? 'Every Bot is paused' : 'Pause every Bot'}
        note={
          isPaused
            ? 'Routines wait too. Brok still answers you.'
            : 'Stops their work now and holds their routines. Brok still answers you.'
        }
      >
        <Button look={isPaused ? 'primary' : 'plain'} onClick={() => onChange(!isPaused)}>
          {isPaused ? 'Resume every Bot' : 'Pause every Bot'}
        </Button>
      </SettingRow>
    </SettingsSection>
  );
}
