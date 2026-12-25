import type { BrainWish, Models } from '@shared/models.ts';
import { Face } from '@/components/Face.tsx';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';
import { useWork } from '../useUsageData.ts';
import { ModelPill } from './ModelPill.tsx';
import { PickableRows } from './picker/PickableRows.tsx';
import type { Picker } from './picker/usePicker.ts';
import { sharesOfUsage } from './shareOfUsage.ts';

export interface ModelRowsProps {
  models: Models;
  picker: Picker;
  changing: string;
  onChoose: (target: string, brain: BrainWish | null) => void;
  onAddKey: () => void;
}

export function EachBot({ changing, ...rows }: ModelRowsProps) {
  const { models, picker } = rows;
  const { data: work } = useWork();
  const shareOf = sharesOfUsage(work?.days ?? []);
  const mainBot = models.bots.find(bot => bot.main)?.id ?? '';
  return (
    <SettingsSection title="Each Bot">
      <PickableRows {...rows} isOpen={models.bots.some(bot => bot.id === picker.target)}>
        {models.bots.map(bot => (
          <SettingRow
            key={bot.id}
            picture={<Face bot={bot} mainBot={mainBot} size={32} />}
            title={bot.name}
            note={bot.purpose}
            isNoteOneLine
          >
            <span className="text-action leading-20 whitespace-nowrap text-dim tabular-nums">
              {shareOf(bot.id)}
            </span>
            <ModelPill target={bot.id} brain={bot.brain} isChanging={changing === bot.id} picker={picker} />
          </SettingRow>
        ))}
      </PickableRows>
    </SettingsSection>
  );
}
