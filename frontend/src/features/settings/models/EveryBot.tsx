import { SegmentedControl } from '@/components/SegmentedControl.tsx';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';
import type { ModelRowsProps } from './EachBot.tsx';
import { ModelPill } from './ModelPill.tsx';
import { PickableRows } from './picker/PickableRows.tsx';
import { ROUTINES } from './useModelChanges.ts';

interface EveryBotProps extends ModelRowsProps {
  onChooseDefault: (model: string) => void;
}

export function EveryBot({ changing, onChooseDefault, ...rows }: EveryBotProps) {
  const { models, picker } = rows;
  return (
    <SettingsSection title="Every Bot">
      <PickableRows {...rows} isOpen={picker.target === ROUTINES}>
        <SettingRow title="Routines" note="Scans and scheduled jobs. A lighter model here saves the most.">
          <ModelPill
            target={ROUTINES}
            brain={models.routines}
            isChanging={changing === ROUTINES}
            picker={picker}
          />
        </SettingRow>
      </PickableRows>
      <SettingRow title="Bots without a choice of their own" note="New Bots start with this on your plan">
        <SegmentedControl
          label="Model for new Bots"
          options={Object.entries(models.names).map(([value, label]) => ({ value, label }))}
          value={models.defaultModel}
          onChange={onChooseDefault}
        />
      </SettingRow>
    </SettingsSection>
  );
}
