import { kindOf } from './barItems.ts';
import { powerInk, type Power } from './power.ts';
import type { BarItem, BarNews } from './types.ts';

const PLAIN = '#8A8FA3';

export function barInk(item: BarItem, { music, sound }: BarNews, power: Power | null) {
  switch (kindOf(item)) {
    case 'battery':
      return power ? powerInk(power) : PLAIN;
    case 'wifi':
      return '#2A8CFF';
    case 'clock':
      return '#9B6BFF';
    case 'now-playing':
      return music ? '#E0559A' : PLAIN;
    case 'sound':
    case 'controlcenter':
      return sound ? '#9AA3B8' : PLAIN;
    default:
      return PLAIN;
  }
}
