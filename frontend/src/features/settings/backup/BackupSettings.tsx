import { SettingsPage } from '../SettingsPage.tsx';
import { EveryDay } from './EveryDay.tsx';
import { MoveComputer } from './MoveComputer.tsx';
import { MoveIn } from './MoveIn.tsx';
import type { Say } from './useBackups.ts';

export function BackupSettings({ onSaid }: { onSaid: Say }) {
  return (
    <SettingsPage title="Backup" description="Your Bots, chats, memories, settings and library, encrypted.">
      <EveryDay onSaid={onSaid} />
      <MoveComputer onSaid={onSaid} />
      <MoveIn onSaid={onSaid} />
    </SettingsPage>
  );
}
