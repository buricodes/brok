import { Face } from '@/components/Face.tsx';
import { ButtonShape, ShapeRow, Words } from '@/components/waiting/shapes.tsx';
import { Waiting } from '@/components/waiting/Waiting.tsx';
import type { KnownTeam } from '../bots/WaitingTeam.tsx';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';
import { Source } from './Sources.tsx';

export const WaitingModels = ({ bots, mainBot }: KnownTeam) => (
  <Waiting what="your models">
    <div className="mt-22 grid border-y border-rule roomy:grid-cols-3">
      <Source
        name="Claude plan"
        logo="Claude"
        state={<Words look="title" sizes={[30, 60, 28]} />}
        note={<Words sizes={[36, 28, 60]} />}
      />
      <Source
        name="API keys"
        logo="Anthropic"
        state={<Words look="title" sizes={[72, 60]} />}
        note="You pay each service for what you use"
      />
      <Source
        name="This computer"
        logo="Ollama"
        state={<Words look="title" sizes={[12, 48, 40]} />}
        note="Free, private, works offline"
      />
    </div>
    <SettingsSection title="Each Bot">
      {bots.map((bot, row) => (
        <SettingRow
          key={bot.id}
          picture={<Face bot={bot} mainBot={mainBot} size={32} />}
          title={bot.name}
          note={<Words sizes={[40, 28, 54, 32]} />}
        >
          <ShapeRow row={row}>
            <ButtonShape width={130} />
          </ShapeRow>
        </SettingRow>
      ))}
    </SettingsSection>
  </Waiting>
);
