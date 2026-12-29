import { hearVoice } from '@/lib/mascots/index.ts';

export function showLoudness(share: number) {
  document.documentElement.style.setProperty('--amp', share.toFixed(3));
  hearVoice(share);
}
