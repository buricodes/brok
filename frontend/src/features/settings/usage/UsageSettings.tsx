import { ProblemNote } from '@/components/ProblemNote.tsx';
import { SettingsPage } from '../SettingsPage.tsx';
import { Limits } from './Limits.tsx';
import { WaysToSave } from './savings/WaysToSave.tsx';
import { useWork } from '../useUsageData.ts';
import { WeekUsage } from './WeekUsage.tsx';
import { WhatYouPay } from './WhatYouPay.tsx';
import { WhoUsedIt } from './WhoUsedIt.tsx';

export interface UsageSettingsProps {
  onGoTo: (page: string) => void;
  onSaid: (message: string) => void;
}

export function UsageSettings({ onGoTo, onSaid }: UsageSettingsProps) {
  const { data: work, error } = useWork();
  return (
    <SettingsPage title="Usage">
      <WeekUsage work={work} onGoTo={onGoTo} />
      <WaysToSave work={work} />
      {work && <WhoUsedIt work={work} onGoTo={onGoTo} />}
      {!work && error && <ProblemNote message={error.message} />}
      <WhatYouPay work={work} />
      <Limits onSaid={onSaid} />
    </SettingsPage>
  );
}
