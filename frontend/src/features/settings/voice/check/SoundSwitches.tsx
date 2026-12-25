import { Switch } from '@/components/Switch.tsx';
import type { SavedAudio } from '@/lib/sound/devices.ts';
import { SettingRow } from '../../SettingRow.tsx';
import type { VoiceCheck } from './VoiceCheck.ts';

const QUIET = 'Cut out background noise';

export function SoundSwitches({ check, saved }: { check: VoiceCheck; saved: SavedAudio }) {
  const computer = saved.mac ? 'my Mac' : 'my computer';
  const follow = `Switch when ${computer} switches`;
  return (
    <div className="mt-16 border-t border-rule">
      <SettingRow title={follow} note="Plug in a headset and Brok moves to it by itself">
        <Switch label={follow} isOn={saved.follow} onChange={check.setFollow} />
      </SettingRow>
      <SettingRow title={QUIET} note="Turn this off if you use a studio microphone">
        <Switch label={QUIET} isOn={saved.quiet} onChange={check.setQuiet} />
      </SettingRow>
    </div>
  );
}
