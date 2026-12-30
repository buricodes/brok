import { ButtonShape, ShapeRow, SquareShape, Words } from '@/components/waiting/shapes.tsx';
import { Shapes, Waiting } from '@/components/waiting/Waiting.tsx';
import { SettingsSection } from '../SettingsSection.tsx';
import { WaitingDictation } from './WaitingDictation.tsx';

const VOICES = [
  { name: [32], accent: [38, 46] },
  { name: [44], accent: [40] },
  { name: [38], accent: [52] },
  { name: [50], accent: [38] },
];

const VoiceRows = () => (
  <>
    {VOICES.map(({ name, accent }, row) => (
      <ShapeRow key={row} row={row}>
        <div className="flex min-h-62 items-center gap-14 border-b border-rule py-9">
          <SquareShape size={44} />
          <div className="min-w-0 flex-1">
            <div>
              <Words look="title" sizes={name} />
            </div>
            <div className="text-note">
              <Words sizes={accent} />
            </div>
          </div>
          <ButtonShape width={52} />
        </div>
      </ShapeRow>
    ))}
  </>
);

export const WaitingVoices = () => (
  <Shapes>
    <VoiceRows />
  </Shapes>
);

export const WaitingVoice = () => (
  <Waiting what="Brok's voice">
    <SettingsSection title="Brok's voice">
      <div className="mt-4">
        <VoiceRows />
      </div>
    </SettingsSection>
    <WaitingDictation />
  </Waiting>
);
