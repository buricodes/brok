import { useState } from 'react';
import { Input } from '@/components/Input.tsx';
import { useSecondPress } from '@/lib/useSecondPress.ts';
import { SettingsSection } from '../SettingsSection.tsx';
import { ButtonLine } from './ButtonLine.tsx';
import { JobButton } from './JobButton.tsx';
import { useExport, useRestoreFile, type Say } from './useBackups.ts';

export function MoveComputer({ onSaid }: { onSaid: Say }) {
  const [typed, setTyped] = useState('');
  const password = typed.trim();
  const forget = () => setTyped('');
  const exportAll = useExport(onSaid, password, forget);
  const restoreFile = useRestoreFile(onSaid, password, forget);
  const { pressed, press } = useSecondPress();

  function restore() {
    if (!password) return onSaid("Type the file's password first");
    press('file', () => restoreFile());
  }

  return (
    <SettingsSection
      title="Move to another computer"
      description="One file, locked with a password you choose. API keys and Claude sign ins are not in it, so add those again after."
    >
      <ButtonLine>
        <Input
          type="password"
          aria-label="Password for the file"
          placeholder="Password, at least 8 characters"
          value={typed}
          onChange={event => setTyped(event.target.value)}
          className="w-280"
        />
        <JobButton
          job="export"
          look="primary"
          label="Export"
          busyLabel="Saving…"
          onClick={() => exportAll()}
        />
        <JobButton
          job="restore-file"
          look={pressed ? 'danger' : 'plain'}
          label={pressed ? 'Replace everything here' : 'Restore from a file'}
          busyLabel="Restoring…"
          onClick={restore}
        />
      </ButtonLine>
    </SettingsSection>
  );
}
