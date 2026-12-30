import type { ReactNode } from 'react';
import { Ring } from './Ring.tsx';

export function Tiles({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-[1.35fr_repeat(4,minmax(0,1fr))] border-t border-line pt-24 pb-28">
      {children}
    </div>
  );
}

interface TileProps {
  name: string;
  value: ReactNode;
  note: ReactNode;
}

const NAME = 'truncate text-day-note text-text-quiet';
const NOTE = 'truncate text-day-label text-text-quiet tabular-nums';

export function Tile({ name, value, note }: TileProps) {
  return (
    <div className="flex min-w-0 flex-col gap-2 border-s border-line px-20">
      <small className={NAME}>{name}</small>
      <b className="text-day-figure font-semibold tracking-unit whitespace-nowrap tabular-nums">{value}</b>
      <span className={NOTE}>{note}</span>
    </div>
  );
}

interface FocusTileProps extends TileProps {
  percent: number;
  label: string;
}

export function FocusTile({ name, value, note, percent, label }: FocusTileProps) {
  return (
    <div className="flex min-w-0 items-center gap-14 pe-20">
      <Ring percent={percent} label={label} />
      <FocusValues name={name} value={value} note={note} />
    </div>
  );
}

export const FocusValues = ({ name, value, note }: TileProps) => (
  <div className="flex min-w-0 flex-col gap-2">
    <small className={NAME}>{name}</small>
    <b className="text-day-hero font-semibold tracking-hero whitespace-nowrap tabular-nums">{value}</b>
    <span className={NOTE}>{note}</span>
  </div>
);
