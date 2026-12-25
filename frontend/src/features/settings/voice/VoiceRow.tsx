import type { Voice } from '@shared/voice.ts';
import { Button } from '@/components/Button.tsx';
import { InUse } from '@/components/InUse.tsx';
import { MovingBars } from '@/components/MovingBars.tsx';
import { SettingRow } from '../SettingRow.tsx';
import { isFastVoice } from './useVoices.ts';

const PLAY = 'M3 1.6 10.4 6 3 10.4z';
const PAUSE = 'M2 2h3v8H2zM7 2h3v8H7z';

interface VoiceRowProps {
  voice: Voice;
  isInUse: boolean;
  isPlaying: boolean;
  onToggle: () => void;
  onUse: () => void;
}

export function VoiceRow({ voice, isInUse, isPlaying, onToggle, onUse }: VoiceRowProps) {
  const name = voice.name.replace(/ \(.*\)$/, '');
  const note = [voice.accent, isFastVoice(voice.id) && 'Starts speaking fastest'].filter(Boolean).join(', ');
  return (
    <SettingRow
      title={name}
      note={note}
      picture={<VoicePicture id={voice.id} name={name} isPlaying={isPlaying} onToggle={onToggle} />}
    >
      {isPlaying && <MovingBars />}
      {isInUse ? <InUse /> : <Button onClick={onUse}>Use</Button>}
    </SettingRow>
  );
}

interface VoicePictureProps {
  id: string;
  name: string;
  isPlaying: boolean;
  onToggle: () => void;
}

function VoicePicture({ id, name, isPlaying, onToggle }: VoicePictureProps) {
  return (
    <button
      type="button"
      aria-label={`${isPlaying ? 'Stop' : 'Hear'} ${name}`}
      onClick={onToggle}
      className="press-motion group/voice relative size-44 flex-none rounded-row bg-button hover:bg-button-hover active:scale-96"
    >
      <span
        className="absolute inset-0 rounded-[inherit] bg-cover bg-center outline-1 -outline-offset-1 outline-picture transition-[filter] duration-120 ease-[ease] group-hover/voice:brightness-115"
        style={{ backgroundImage: `url('/brok/voice-face?id=${encodeURIComponent(id)}')` }}
      />
      <span className="absolute -right-4 -bottom-4 grid size-20 place-items-center rounded-half bg-text text-page shadow-badge">
        <svg viewBox="0 0 12 12" aria-hidden="true" className="size-9">
          <path d={isPlaying ? PAUSE : PLAY} fill="currentColor" />
        </svg>
      </span>
    </button>
  );
}
