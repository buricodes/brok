import type { Backup } from '@shared/backup.ts';
import { Button } from '@/components/Button.tsx';
import { Fold } from '@/components/Fold.tsx';
import { useKeptState } from '@/lib/useKeptState.ts';
import { useSecondPress } from '@/lib/useSecondPress.ts';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';
import { momentInWords, sizeInWords } from './backupWords.ts';
import { JobButton } from './JobButton.tsx';
import { useEarlierDays, useRestoreDay, useSaveNow, type Say } from './useBackups.ts';

function lastBackup(latest?: Backup) {
  if (!latest) return 'Keeps the last 7 in the Brok folder';
  return `Last one ${momentInWords(latest.at)}, ${sizeInWords(latest.bytes)}. Keeps the last 7 in the Brok folder.`;
}

export function EveryDay({ onSaid }: { onSaid: Say }) {
  const days = useEarlierDays();
  const saveNow = useSaveNow(onSaid);
  const restoreDay = useRestoreDay(onSaid);
  const { pressed, press } = useSecondPress();
  const [isOpen, setIsOpen] = useKeptState('backup.is-open', false);
  return (
    <SettingsSection title="Every day">
      <SettingRow title="Automatic backup" note={lastBackup(days[0])}>
        <JobButton job="save" label="Back up now" busyLabel="Backing up…" onClick={() => saveNow()} />
      </SettingRow>
      <SettingRow title="Go back to an earlier day" note="Brok saves a safety copy first, then opens again">
        <Button disabled={!days.length} aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? 'Close' : 'Choose a backup'}
        </Button>
      </SettingRow>
      <Fold isOpen={isOpen} isKept>
        {days.map(({ name, at, bytes }) => (
          <SettingRow key={name} title={momentInWords(at)} note={sizeInWords(bytes)}>
            <JobButton
              job="restore-day"
              look={pressed === name ? 'primary' : 'plain'}
              label={pressed === name ? 'Go back to this day' : 'Restore'}
              busyLabel="Restoring…"
              onClick={() => press(name, () => restoreDay(name))}
            />
          </SettingRow>
        ))}
      </Fold>
    </SettingsSection>
  );
}
