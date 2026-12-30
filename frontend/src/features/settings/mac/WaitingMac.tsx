import { SliderShape, SwitchShape, Words } from '@/components/waiting/shapes.tsx';
import { Waiting } from '@/components/waiting/Waiting.tsx';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';
import { PermissionsSection } from './PermissionsSection.tsx';

const nothing = () => undefined;

export const WaitingMac = () => (
  <Waiting what="what Brok may use here">
    <PermissionsSection permissions={undefined} problem={undefined} onAllow={nothing} />
    <SettingsSection title="Work">
      <SettingRow title="Bots at the same time" note={<Words sizes={[34, 20, 30, 24, 40]} />}>
        <SliderShape className="w-190" />
        <span className="w-24 text-end">
          <Words sizes={[12]} />
        </span>
      </SettingRow>
      <SettingRow title="Give Bots their own computers" note={<Words sizes={[36, 28, 44, 32]} />}>
        <SwitchShape />
      </SettingRow>
      <SettingRow
        title="Let Bots use my Chrome"
        note="For sites where you are signed in. They open their own tabs."
      >
        <SwitchShape />
      </SettingRow>
    </SettingsSection>
  </Waiting>
);
