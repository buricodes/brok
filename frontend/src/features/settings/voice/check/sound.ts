import { audioDevicesSchema } from '@shared/audio.ts';
import { callBrok } from '@/lib/api.ts';
import { currentDevices, type AudioDevice, type SavedAudio } from '@/lib/sound/devices.ts';

export type Side = 'mic' | 'speaker';

const KINDS = ['builtin', 'usb', 'monitor', 'bluetooth', 'airplay', 'phone', 'virtual', 'other'] as const;
export type DeviceKind = (typeof KINDS)[number];

export interface Device {
  name: string;
  base: string;
  id: string;
  kind: DeviceKind;
  level: number | null;
  isUsual: boolean;
  isInUse: boolean;
}

export interface Sound {
  mic: Device[];
  speaker: Device[];
  saved: SavedAudio;
}

export const LOW_LEVEL = 25;

const KIND_OF_HINT: Record<string, DeviceKind> = {
  'built-in': 'builtin',
  bluetooth: 'bluetooth',
  virtual: 'virtual',
  aggregate: 'virtual',
  airplay: 'airplay',
};

const kindOf = (kind: string | undefined, hint: string): DeviceKind =>
  KINDS.find(known => known === kind) ?? KIND_OF_HINT[hint] ?? 'other';

export const inUse = (devices: Device[] | undefined) => devices?.find(device => device.isInUse);

export async function loadSound(): Promise<Sound> {
  const [current, system] = await Promise.all([
    currentDevices(),
    callBrok('audio-devices', {}, audioDevicesSchema).catch(() => ({ devices: [] })),
  ]);
  function describe(side: Side, device: AudioDevice): Device {
    const real = system.devices.find(known => known[side] && known.name === device.base);
    return {
      name: device.name,
      base: device.base,
      id: device.id,
      kind: kindOf(real?.kind, device.hint),
      level: real?.[side]?.muted ? 0 : (real?.[side]?.level ?? null),
      isUsual: device === current.now[side].usual,
      isInUse: device === current[side],
    };
  }
  const { mic, speaker } = current.now;
  return {
    mic: mic.real.map(device => describe('mic', device)),
    speaker: speaker.real.map(device => describe('speaker', device)),
    saved: current.saved,
  };
}
