import { Button } from '@/components/Button.tsx';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';
import { useBlockedSites } from './useBots.ts';

export function BlockedSites({ onProblem }: { onProblem: (message: string) => void }) {
  const { sites, allow } = useBlockedSites(onProblem);
  if (!sites.length) return null;
  return (
    <SettingsSection
      title="Sites no Bot may open"
      description="You blocked these after a page tried to give a Bot orders."
    >
      {sites.map(({ host }) => (
        <SettingRow key={host} title={host}>
          <Button aria-label={`Allow ${host} again`} onClick={() => allow(host)}>
            Allow again
          </Button>
        </SettingRow>
      ))}
    </SettingsSection>
  );
}
