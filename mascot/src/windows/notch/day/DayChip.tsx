import type { CSSProperties } from 'react';
import { lengthOf } from './dayTimes.ts';

export const Swatch = ({ color }: { color?: string }) => (
  <span className="dk-sw" style={{ '--c': color } as CSSProperties} />
);

interface DayChipProps {
  color?: string;
  name: string;
  minutes: number;
}
export const DayChip = ({ color, name, minutes }: DayChipProps) => (
  <span className="dk-chip">
    <Swatch color={color} />
    {name} <b>{lengthOf(minutes)}</b>
  </span>
);
