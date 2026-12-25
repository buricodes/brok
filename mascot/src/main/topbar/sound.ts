import { askMacLater } from '../native/index.ts';

const LOUDEST = 100;

export interface Sound {
  name: string;
  kind: string;
  level: number | null;
  muted: boolean;
}

let sound: Sound | null = null;

export const currentSound = () => sound;

export async function readSound() {
  const { devices = [] } = await askMacLater('sound');
  const device = devices.find(each => each.speaker?.usual);
  sound = device?.speaker
    ? { name: device.name, kind: device.kind, level: device.speaker.level, muted: device.speaker.muted }
    : null;
}

export async function setLevel(wanted: unknown) {
  if (!sound) return;
  const level = Math.max(0, Math.min(LOUDEST, Math.round(Number(wanted) || 0)));
  sound.level = level;
  sound.muted = false;
  await askMacLater('soundLevel', { side: 'speaker', name: sound.name, level }).catch(() => {});
}
