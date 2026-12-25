import type { Computer, MacSpeed, MacSwitches } from '@shared/computer.ts';
import { SegmentedControl } from '@/components/SegmentedControl.tsx';
import { Switch } from '@/components/Switch.tsx';
import { TextArea } from '@/components/TextArea.tsx';
import { savedOrTyped } from '@/lib/saving.ts';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';
import { useMacSwitches, type ComputerChanges } from './useComputer.ts';

const SPEEDS: { value: MacSpeed; label: string }[] = [
  { value: 'careful', label: 'Careful' },
  { value: 'normal', label: 'Normal' },
  { value: 'fast', label: 'Fast' },
];
const SPEED_NOTES: Record<MacSpeed, string> = {
  careful: 'Slow, with a pause after each step, so you can follow',
  normal: 'A steady pace you can still follow',
  fast: 'As quick as your apps allow',
};
const SWITCHES: { name: keyof MacSwitches; title: string; note: string }[] = [
  {
    name: 'rightClick',
    title: 'Right click anywhere with ⌘',
    note: 'Rewrite, translate or ask about what you selected',
  },
  {
    name: 'dayTracking',
    title: 'Keep track of my day',
    note: 'Shows where your time goes in Your day. Stays on this Mac.',
  },
];
const LONGEST_RULES = 2000;

interface UsingYourMacProps {
  mac: Computer['mac'];
  changes: ComputerChanges;
  onProblem: (message: string) => void;
}

export function UsingYourMac({ mac, changes, onProblem }: UsingYourMacProps) {
  const { switches, change } = useMacSwitches(onProblem);
  return (
    <SettingsSection title="When Brok uses your Mac">
      <SettingRow title="Speed" note={SPEED_NOTES[mac.speed]}>
        <SegmentedControl
          label="Speed"
          options={SPEEDS}
          value={mac.speed}
          onChange={macSpeed => changes.change({ macSpeed })}
        />
      </SettingRow>
      <label className="grid gap-6 py-12">
        <span className="font-strong">Your rules</span>
        <TextArea
          label="Your rules"
          value={mac.rules}
          rows={3}
          maxLength={LONGEST_RULES}
          placeholder="For example: use Apple Mail for email. Never touch my Downloads folder."
          onSave={typed => savedOrTyped(typed, () => changes.saveRules(typed), onProblem)}
        />
      </label>
      {switches &&
        SWITCHES.map(({ name, title, note }) => (
          <SettingRow key={name} title={title} note={note}>
            <Switch label={title} isOn={switches[name]} onChange={isOn => change({ [name]: isOn })} />
          </SettingRow>
        ))}
    </SettingsSection>
  );
}
