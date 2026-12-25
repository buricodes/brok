import { useState } from 'react';
import { Slider } from '@/components/Slider.tsx';
import { SettingRow } from '../SettingRow.tsx';

const SLOWEST = 0.8;
const FASTEST = 1.4;

interface SpeedRowProps {
  saved: number;
  canChange: boolean;
  onSave: (speed: number) => void;
}

export function SpeedRow({ saved, canChange, onSave }: SpeedRowProps) {
  const [speed, setSpeed] = useState(saved);
  function save(deepgramSpeed: number) {
    onSave(deepgramSpeed);
  }
  return (
    <SettingRow title="Speed" note={canChange ? undefined : 'This voice has one speed'}>
      <Slider
        label="Speed"
        min={SLOWEST}
        max={FASTEST}
        step={0.1}
        value={speed}
        disabled={!canChange}
        onSlide={setSpeed}
        onChange={save}
        className="w-190"
      />
      <span className="w-36 text-end tabular-nums">{`${speed.toFixed(1)}×`}</span>
    </SettingRow>
  );
}
