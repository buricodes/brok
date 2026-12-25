import { Switch } from '@/components/Switch.tsx';
import { usePreference } from '@/lib/preferences.ts';
import { SettingRow } from './SettingRow.tsx';

interface PreferenceRowProps {
  name: string;
  title: string;
  note?: string;
  startsOn?: boolean;
  onChange: () => void;
}

export function PreferenceRow({ name, title, note, startsOn = false, onChange }: PreferenceRowProps) {
  const [isOn, setIsOn] = usePreference(name, startsOn);
  function change(next: boolean) {
    setIsOn(next);
    onChange();
  }
  return (
    <SettingRow title={title} note={note}>
      <Switch label={title} isOn={isOn} onChange={change} />
    </SettingRow>
  );
}
