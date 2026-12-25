import { openCallSound } from '@/lib/sound/MeetingRecorder.ts';
import { mac } from '../bridge.ts';

declare global {
  interface Window {
    openCallSound: () => Promise<boolean>;
  }
}

let opened: MediaStream | null = null;

export function shareCallSound() {
  window.openCallSound = async () => {
    opened = await openCallSound();
    return !!opened;
  };
}
export async function callSound() {
  const isOpen = await mac().openCall();
  return isOpen ? opened : null;
}
