import { Switch } from '@/components/Switch.tsx';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';

const TITLE = 'Run every Bot straight on a key';

interface WithoutClaudeCodeProps {
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}

export function WithoutClaudeCode({ isOn, onChange }: WithoutClaudeCodeProps) {
  return (
    <SettingsSection title="Without Claude Code">
      <SettingRow
        title={TITLE}
        note="Bots lose their plugins and connectors. Only for when you don't want Claude Code."
      >
        <Switch label={TITLE} isOn={isOn} onChange={onChange} />
      </SettingRow>
    </SettingsSection>
  );
}
