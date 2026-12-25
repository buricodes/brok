import { Slider } from '@/components/Slider.tsx';
import { cn } from '@/lib/cn.ts';
import { inUse, LOW_LEVEL, type Side, type Sound } from './sound.ts';

const NAMES = {
  mic: { label: 'Your level', spoken: 'Microphone level', place: 'left-0' },
  speaker: { label: 'Volume', spoken: 'Speaker volume', place: 'right-0' },
};

interface LevelSliderProps {
  side: Side;
  sound: Sound | null;
  top: number;
  onSlide: (level: number) => void;
  onChange: (level: number) => void;
}

export function LevelSlider({ side, sound, top, onSlide, onChange }: LevelSliderProps) {
  const device = inUse(sound?.[side]);
  if (!device) return null;
  const { level } = device;
  const { label, spoken, place } = NAMES[side];
  const className = cn(
    'absolute flex min-h-28 w-device items-center gap-10 text-action leading-20 text-dim',
    place,
  );
  if (level === null)
    return (
      <div className={className} style={{ top }}>
        <span>{`${label}: use the buttons on the device`}</span>
      </div>
    );
  const isLow = side === 'mic' && level < LOW_LEVEL;
  return (
    <label className={className} style={{ top }}>
      <span>{label}</span>
      <Slider
        label={spoken}
        min={0}
        max={100}
        value={level}
        tone={isLow ? 'amber' : 'pink'}
        onSlide={onSlide}
        onChange={onChange}
        className="w-auto min-w-0 flex-1"
      />
      <span className={cn('w-36 text-end tabular-nums', isLow ? 'text-amber' : 'text-muted')}>
        {`${level}%`}
      </span>
    </label>
  );
}
