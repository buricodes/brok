import type { Models, PlanOut } from '@shared/models.ts';
import { SegmentedControl } from '@/components/SegmentedControl.tsx';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';

const TITLE = 'When the plan runs out';
const OPTIONS: { value: PlanOut['how']; label: string }[] = [
  { value: 'wait', label: 'Wait' },
  { value: 'key', label: 'Use a key' },
  { value: 'local', label: 'This computer' },
];

function inWords({ planOut, ollama, found }: Models) {
  if (planOut.how === 'wait')
    return {
      title: 'Bots wait until it is back',
      note: 'Routines are skipped. Brok still answers you.',
    };
  if (planOut.how === 'key')
    return {
      title: 'Bots carry on with your Anthropic key',
      note: 'You pay for each run until the plan is back.',
    };
  const model = planOut.model || [...ollama.models, ...found].find(({ ready, tools }) => ready && tools)?.id;
  return {
    title: `Bots carry on with ${model ?? 'an open model'} on this computer`,
    note: 'Free and slower. They go back to Claude by themselves.',
  };
}

interface PlanRunsOutProps {
  models: Models;
  onChange: (how: PlanOut['how']) => void;
}

export function PlanRunsOut({ models, onChange }: PlanRunsOutProps) {
  return (
    <SettingsSection title={TITLE}>
      <SettingRow {...inWords(models)}>
        <SegmentedControl label={TITLE} options={OPTIONS} value={models.planOut.how} onChange={onChange} />
      </SettingRow>
    </SettingsSection>
  );
}
