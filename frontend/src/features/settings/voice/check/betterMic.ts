import type { HeardByMic } from './Meters.ts';
import type { Device } from './sound.ts';

const NEARLY_AS_CLEAR = 0.6;
const CLEAR_ENOUGH = 2;
const CLEARLY_BETTER = 1.5;

export function betterMic(heard: HeardByMic, mics: Device[], current?: string) {
  const isRival = (name: string) =>
    name !== current && mics.some(mic => mic.name === name && mic.kind !== 'virtual');
  const rivals = [...heard].filter(([name]) => isRival(name));
  const clearest = Math.max(0, ...rivals.map(([, { clear }]) => clear));
  const [best] = rivals
    .filter(([, { clear }]) => clear >= clearest * NEARLY_AS_CLEAR)
    .sort(([, a], [, b]) => b.peak - a.peak);
  if (!best) return '';
  const [name, { clear }] = best;
  const clearNow = heard.get(current ?? '')?.clear ?? 0;
  return clear > CLEAR_ENOUGH && clear > clearNow * CLEARLY_BETTER ? name : '';
}
