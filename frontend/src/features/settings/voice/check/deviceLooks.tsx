import type { ReactNode } from 'react';
import type { Device, DeviceKind, Side } from './sound.ts';

const DRAWINGS = {
  usb: 'M8 3h8v6H8zM6.5 9h11v8a4 4 0 0 1-4 4h-3a4 4 0 0 1-4-4zM10.500 5.800h.01M13.500 5.800h.01',
  mic: 'M12 3a3.500 3.500 0 0 1 3.500 3.500v5a3.500 3.500 0 0 1-7 0v-5A3.500 3.500 0 0 1 12 3zM5 11.500a7 7 0 0 0 14 0M12 18.500V21M8.500 21h7',
  laptop: 'M5 5.500h14v10H5zM2.500 18.500h19',
  monitor: 'M3.500 4.500h17v11h-17zM12 15.500v4M8.500 19.500h7',
  headphones:
    'M4.500 14v-2a7.500 7.500 0 0 1 15 0v2M4.500 14h3v6h-1.500a1.500 1.500 0 0 1-1.500-1.500zM19.500 14h-3v6h1.500a1.500 1.500 0 0 0 1.500-1.500z',
  phone:
    'M8 3h8a1.500 1.500 0 0 1 1.500 1.500v15A1.500 1.500 0 0 1 16 21H8a1.500 1.500 0 0 1-1.500-1.500v-15A1.500 1.500 0 0 1 8 3zM11 18h2',
  app: 'M4 10v4M8 7v10M12 4v16M16 8v8M20 10v4',
};

interface Look {
  drawing: keyof typeof DRAWINGS;
  label: string;
}

const LOOKS: Record<Exclude<DeviceKind, 'usb' | 'other'>, Look> = {
  builtin: { drawing: 'laptop', label: 'Built in' },
  monitor: { drawing: 'monitor', label: 'Monitor' },
  bluetooth: { drawing: 'headphones', label: 'Bluetooth' },
  airplay: { drawing: 'monitor', label: 'AirPlay' },
  phone: { drawing: 'phone', label: 'iPhone or iPad' },
  virtual: { drawing: 'app', label: 'Made by an app' },
};

const soundsLikeMic = (name: string) => /\bmic|microphone|podcast/i.test(name);

function lookOf({ kind, name }: Device, side: Side): Look {
  const isMic = side === 'mic';
  if (kind === 'other')
    return isMic ? { drawing: 'mic', label: 'Microphone' } : { drawing: 'headphones', label: 'Speaker' };
  if (kind !== 'usb') return LOOKS[kind];
  if (!soundsLikeMic(name)) return { drawing: 'usb', label: 'USB adapter' };
  return isMic
    ? { drawing: 'mic', label: 'USB microphone' }
    : { drawing: 'headphones', label: 'Headphone socket on the mic' };
}

export const labelOf = (device: Device, side: Side) => lookOf(device, side).label;

export function DeviceIcon({ device, side }: { device: Device; side: Side }): ReactNode {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={DRAWINGS[lookOf(device, side).drawing]} />
    </svg>
  );
}
