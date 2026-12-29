import type { DrawingBridge, PointerMood, PointerSpot } from './bridge.ts';
import { PointerMotion, type PointerFrame } from './PointerMotion.ts';

const CALM = '(prefers-reduced-motion: reduce)';
const SETTLES_MS = 450;
const DONE_MS = 1000;
const ACTIONS = new Set<PointerMood | undefined>(['press', 'type', 'move']);

const isResting = ({ mood, glide }: PointerSpot) => (mood === 'think' || mood === 'read') && !glide;

interface SceneNeeds {
  paint: (drawn: PointerFrame) => void;
  onSpot: (spot: PointerSpot) => void;
  onLeave: () => void;
}

export class PointerScene {
  readonly #needs: SceneNeeds;
  readonly #motion: PointerMotion;
  #frame = 0;
  #mood: PointerMood | undefined;
  #later: ReturnType<typeof setTimeout> | undefined;

  constructor(needs: SceneNeeds) {
    const calm = window.matchMedia(CALM);
    this.#needs = needs;
    this.#motion = new PointerMotion(() => calm.matches);
  }

  follow(mac: DrawingBridge) {
    mac.onPointer(next => {
      clearTimeout(this.#later);
      if (!next) this.#leaveSoon();
      else if (isResting(next) && ACTIONS.has(this.#mood)) this.#after(SETTLES_MS, () => this.#show(next));
      else {
        this.#show(next);
        if (next.isLeaving) this.#after(next.glide, this.#leave);
      }
    });
  }

  stop() {
    clearTimeout(this.#later);
    cancelAnimationFrame(this.#frame);
  }

  #after(ms: number | undefined, act: () => void) {
    this.#later = setTimeout(act, ms);
  }

  #leaveSoon() {
    if (this.#mood === 'done') this.#after(DONE_MS, this.#leave);
    else this.#leave();
  }

  #leave = () => {
    cancelAnimationFrame(this.#frame);
    this.#needs.onLeave();
    this.#motion.forget();
    this.#mood = undefined;
  };

  #show(next: PointerSpot) {
    this.#mood = next.mood;
    this.#motion.go(next, performance.now());
    this.#needs.onSpot(next);
    this.#run();
  }

  #run = () => {
    cancelAnimationFrame(this.#frame);
    const now = performance.now();
    const drawn = this.#motion.isDue(now) ? this.#motion.draw(now) : null;
    if (drawn) this.#needs.paint(drawn);
    if (this.#motion.isMoving(now)) this.#frame = requestAnimationFrame(this.#run);
  };
}
