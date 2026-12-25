import { audioChoicesSchema } from '@shared/audio.ts';
import type { AudioChoices } from '@shared/audio.ts';
import { postJson } from '@/lib/home.ts';

export interface AudioDevice {
  id: string;
  group: string;
  base: string;
  name: string;
  hint: string;
}
export interface AudioSide {
  real: AudioDevice[];
  usual: AudioDevice | null;
}
export type SavedAudio = Pick<AudioChoices, 'mic' | 'speaker' | 'follow' | 'quiet'> & Partial<AudioChoices>;

const HINT = / \((?:([0-9a-f]{4}:[0-9a-f]{4})|(Built-in|Bluetooth|Virtual|Aggregate|AirPlay))\)$/i;
const STAND_IN = 'default';
const STAND_INS = [STAND_IN, 'communications'];

let saved: SavedAudio = { mic: null, speaker: null, follow: true, quiet: true };

async function loadSaved() {
  try {
    const answer = await postJson('/brok/app/audio');
    const choices = audioChoicesSchema.safeParse(await answer.json());
    if (choices.success) saved = choices.data;
  } catch {
    return saved;
  }
  return saved;
}

export const plainName = (label = '') =>
  label
    .replace(/^(Default|Communications) - /, '')
    .replace(HINT, '')
    .trim();

function namedDevices(devices: MediaDeviceInfo[], word: string): AudioDevice[] {
  const seen = new Map<string, number>();
  return devices
    .filter(device => device.deviceId && !STAND_INS.includes(device.deviceId))
    .map((device, place) => {
      const base = plainName(device.label) || `${word} ${place + 1}`;
      const count = (seen.get(base) ?? 0) + 1;
      seen.set(base, count);
      return {
        id: device.deviceId,
        group: device.groupId,
        base,
        name: count > 1 ? `${base} ${count}` : base,
        hint: (HINT.exec(device.label)?.[2] ?? '').toLowerCase(),
      };
    });
}

function sideOf(all: MediaDeviceInfo[], kind: MediaDeviceKind): AudioSide {
  const here = all.filter(device => device.kind === kind);
  const real = namedDevices(here, kind === 'audioinput' ? 'Microphone' : 'Speaker');
  const standIn = here.find(device => device.deviceId === STAND_IN);
  if (!standIn) return { real, usual: real[0] ?? null };
  const named = real.filter(device => device.base === plainName(standIn.label));
  const usual = named.find(device => device.group === standIn.groupId) ?? named[0] ?? real[0] ?? null;
  return { real, usual };
}

export async function listDevices() {
  const all = await navigator.mediaDevices.enumerateDevices();
  return { mic: sideOf(all, 'audioinput'), speaker: sideOf(all, 'audiooutput') };
}

function pick(side: AudioSide, wanted: SavedAudio['mic']) {
  const chosen = wanted && side.real.find(device => device.name === wanted.name);
  if (!chosen) return side.usual;
  const hasMacMoved =
    saved.follow &&
    wanted.usual !== side.usual?.name &&
    side.real.some(device => device.name === wanted.usual);
  return hasMacMoved ? side.usual : chosen;
}

export async function currentDevices() {
  const [now] = await Promise.all([listDevices(), loadSaved()]);
  return { mic: pick(now.mic, saved.mic), speaker: pick(now.speaker, saved.speaker), now, saved };
}
