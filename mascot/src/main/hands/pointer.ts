import type { Rectangle } from 'electron';
import type { Frame } from '../native/types.ts';
import { wait } from '../lib/wait.ts';
import type { Pointer, PointerMood } from './types.ts';

const EXPLAINS_MS = 7000;
const FULL_GLIDE_AT = 700;
const LEAST_GLIDE = 0.45;
const BELOW_NOTCH = 26;
const READS_FROM_TOP = 0.3;
const MOST_FROM_TOP = 220;

type Spot = Pick<Pointer, 'x' | 'y'>;
interface PointerNeeds {
  show: (pointer: Pointer | null) => void;
  panelRect: () => Rectangle | null;
}

const isInside = ({ x, y }: Spot, frame: Frame) =>
  x >= frame.x && x <= frame.x + frame.w && y >= frame.y && y <= frame.y + frame.h;

export class BrokPointer {
  glide = 0;
  readonly #needs: PointerNeeds;
  #at: Spot | null = null;
  #explainsUntil = 0;

  constructor(needs: PointerNeeds) {
    this.#needs = needs;
  }

  come() {
    const panel = this.#needs.panelRect();
    this.#explainsUntil = 0;
    this.#at = panel && { x: panel.x + panel.width / 2, y: panel.y + panel.height + BELOW_NOTCH };
    this.feel('think');
  }

  async go(x: number, y: number, mood: PointerMood, label = '') {
    const glide = this.#glideTo({ x, y });
    this.#explainsUntil = mood === 'explain' ? Date.now() + EXPLAINS_MS : 0;
    this.#at = { x, y };
    this.#needs.show({ x, y, mood, label, glide });
    if (mood !== 'explain') await wait(glide);
  }

  feel(mood: PointerMood, label = '') {
    if (!this.#at || (mood !== 'ask' && Date.now() < this.#explainsUntil)) return;
    this.#needs.show({ ...this.#at, mood, label, glide: 0 });
  }

  readIn(window?: Frame) {
    if (!window || !this.#at || isInside(this.#at, window)) return this.feel('read');
    if (Date.now() < this.#explainsUntil) return;
    const down = Math.min(MOST_FROM_TOP, window.h * READS_FROM_TOP);
    void this.go(window.x + window.w / 2, window.y + down, 'read');
  }

  leave(isDone: boolean) {
    this.#explainsUntil = 0;
    if (isDone) this.feel('done');
    this.#at = null;
    this.#needs.show(null);
  }

  #glideTo(to: Spot) {
    if (!this.#at) return 0;
    const far = Math.hypot(to.x - this.#at.x, to.y - this.#at.y);
    return Math.round(this.glide * Math.min(1, Math.max(LEAST_GLIDE, far / FULL_GLIDE_AT)));
  }
}
