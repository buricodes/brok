import { Store } from '@/lib/Store.ts';

export const BARS = 5;
const MIDDLE = BARS >> 1;
const RAISE = 1.1;
const LOWEST = 0.18;

export class Levels extends Store<number[]> {
  constructor() {
    super([]);
  }

  add(peak: number) {
    this.set([...this.state, Math.min(1, Math.sqrt(peak) * RAISE)].slice(-BARS));
  }

  clear() {
    this.set([]);
  }
}

export const heightOf = (levels: number[], bar: number) =>
  LOWEST + (1 - LOWEST) * (levels.at(-1 - Math.abs(bar - MIDDLE)) ?? 0);
