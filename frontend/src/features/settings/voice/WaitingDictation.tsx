import { ButtonShape, SwitchShape, Words } from '@/components/waiting/shapes.tsx';
import { Shapes } from '@/components/waiting/Waiting.tsx';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';
import { DICTATION_SWITCHES } from './dictationWords.ts';

export const WaitingDictation = () => (
  <Shapes>
    <SettingsSection title="Dictation">
      {['Writing style', 'In email'].map(title => (
        <SettingRow key={title} title={title} note={<Words sizes={[52, 40, 28]} />}>
          <ButtonShape width={240} className="h-34" />
        </SettingRow>
      ))}
      {DICTATION_SWITCHES.map(({ name, title, note }) => (
        <SettingRow key={name} title={title} note={note}>
          <SwitchShape />
        </SettingRow>
      ))}
    </SettingsSection>
  </Shapes>
);
