import { currentDevices } from './devices.ts';

interface Player {
  sinkId?: unknown;
  setSinkId?: (id: string) => Promise<void>;
}

let isElsewhere = false;
export const isSpeakerElsewhere = () => isElsewhere;

export async function aimAtSpeaker(given: AudioContext | HTMLMediaElement) {
  const player: Player = given as object;
  if (!player.setSinkId) return null;
  try {
    const { speaker, now } = await currentDevices();
    const id = speaker && speaker !== now.speaker.usual ? speaker.id : '';
    isElsewhere = !!id;
    if ((player.sinkId || '') !== id) await player.setSinkId(id);
    return speaker;
  } catch {
    return null;
  }
}
