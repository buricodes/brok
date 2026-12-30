import type { BotLook } from '@shared/usage.ts';
import { BotFace } from '@/components/BotFace.tsx';
import { Icon } from '@/components/Icon.tsx';
import { ButtonShape, Words } from '@/components/waiting/shapes.tsx';
import { Waiting } from '@/components/waiting/Waiting.tsx';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';

export interface KnownTeam {
  bots: BotLook[];
  mainBot: string;
}

const NOTES = [
  [32, 22, 48, 52],
  [32, 36, 18, 22],
  [28, 36, 14, 18, 40],
];

export const WaitingTeam = ({ bots, mainBot }: KnownTeam) => (
  <Waiting what="your Bots">
    <div className="mt-18">
      {bots.map((bot, row) => (
        <div
          key={bot.id}
          style={{ '--row': row }}
          className="flex min-h-60 items-center gap-14 border-b border-rule last:border-b-0"
        >
          <BotFace bot={bot} mainBot={mainBot} size={34} />
          <span className="min-w-0 flex-1">
            <b className="font-strong">{bot.name}</b>
            <small className="block text-note">
              <Words sizes={NOTES[row % NOTES.length] ?? []} />
            </small>
          </span>
          <Icon name="chevron" className="size-14" />
        </div>
      ))}
    </div>
    <SettingsSection title="All of them">
      <SettingRow title="Pause every Bot" note={<Words sizes={[34, 30, 24, 40, 28]} />}>
        <ButtonShape width={126} />
      </SettingRow>
    </SettingsSection>
  </Waiting>
);
