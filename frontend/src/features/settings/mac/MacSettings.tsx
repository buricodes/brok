import { useEffect, useEffectEvent } from 'react';
import { SettingsPage } from '../SettingsPage.tsx';
import { PermissionsSection } from './PermissionsSection.tsx';
import { useComputer, useComputerChanges, usePermissions } from './useComputer.ts';
import { UsingYourMac } from './UsingYourMac.tsx';
import { WaitingMac } from './WaitingMac.tsx';
import { WorkSection } from './WorkSection.tsx';

interface MacSettingsProps {
  onPermissionsUnknown: (problem: string) => void;
  onSaid: (message: string) => void;
}

const isMac = () => navigator.platform.includes('Mac');

export function MacSettings({ onPermissionsUnknown, onSaid }: MacSettingsProps) {
  const { data: computer } = useComputer();
  const { data: permissions, error } = usePermissions();
  const changes = useComputerChanges(onSaid);
  const problem = permissions ? undefined : error?.message;

  const tellWindow = useEffectEvent(onPermissionsUnknown);
  useEffect(() => {
    if (problem) tellWindow(problem);
  }, [problem]);

  return (
    <SettingsPage
      title={computer && problem && !isMac() ? 'This computer' : 'This Mac'}
      description="What Brok may use here, and how hard it can work your computer."
    >
      {computer ? (
        <>
          <PermissionsSection
            permissions={permissions}
            problem={problem}
            onAllow={kind => void changes.allow(kind)}
          />
          <WorkSection computer={computer} changes={changes} />
          {permissions && <UsingYourMac mac={computer.mac} changes={changes} onProblem={onSaid} />}
        </>
      ) : (
        <WaitingMac />
      )}
    </SettingsPage>
  );
}
