import type { UpdateState } from '@shared/update.ts';
import { Button } from '@/components/Button.tsx';
import { SettingRow } from './SettingRow.tsx';
import { useUpdate } from './useUpdate.ts';

function noteFor(update: UpdateState | undefined, isLost: boolean) {
  if (update?.available) return `Version ${update.latest} is ready to install`;
  if (isLost) return 'Brok could not look for updates. Check your connection.';
  return update ? 'You have the latest version' : 'Checking…';
}

interface VersionRowProps {
  onChecked: () => Promise<void>;
  onShowUpdate: () => void;
  onProblem: (message: string) => void;
}

export function VersionRow({ onChecked, onShowUpdate, onProblem }: VersionRowProps) {
  const { update, isLost, check, isChecking } = useUpdate({ onChecked, onProblem });
  return (
    <SettingRow title={`Brok ${update?.current ?? ''}`} note={noteFor(update, isLost)}>
      {update?.available ? (
        <Button look="primary" onClick={onShowUpdate}>
          Update
        </Button>
      ) : (
        <Button disabled={isChecking} onClick={() => check()}>
          {isChecking ? 'Checking…' : 'Check for updates'}
        </Button>
      )}
    </SettingRow>
  );
}
