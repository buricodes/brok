import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';

const ROW = 36;
const LEADING = 900;
const TRAILING = 420;
const DAMPING = 0.84;
const LONGEST_STEP = 0.032;
const USUAL_STEP = 0.016;
const CLOSE_ENOUGH = 0.3;
const SLOW_ENOUGH = 6;

interface Edge {
  at: number;
  speed: number;
  to: number;
}

function pull(edge: Edge, stiffness: number, seconds: number) {
  const push = (edge.to - edge.at) * stiffness - edge.speed * 2 * Math.sqrt(stiffness) * DAMPING;
  edge.speed += push * seconds;
  edge.at += edge.speed * seconds;
}
const rest = (edge: Edge) => Object.assign(edge, { at: edge.to, speed: 0 });

export class GlidingPill {
  #pill: HTMLElement;
  #top: Edge = { at: 0, speed: 0, to: 0 };
  #bottom: Edge = { at: ROW, speed: 0, to: ROW };
  #frame = 0;
  #lastAt = 0;

  constructor(pill: HTMLElement) {
    this.#pill = pill;
  }

  moveTo(top: number, isJump: boolean) {
    this.#top.to = top;
    this.#bottom.to = top + ROW;
    if (isJump || prefersLessMotion()) {
      rest(this.#top);
      rest(this.#bottom);
      return this.#paint();
    }
    if (this.#frame) return;
    this.#lastAt = performance.now();
    this.#frame = requestAnimationFrame(this.#step);
  }

  stop() {
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
  }

  #step = (now: number) => {
    const seconds = Math.min(LONGEST_STEP, (now - this.#lastAt) / 1000 || USUAL_STEP);
    this.#lastAt = now;
    const [top, bottom] = [this.#top, this.#bottom];
    const isGoingDown = top.to > top.at;
    pull(top, isGoingDown ? TRAILING : LEADING, seconds);
    pull(bottom, isGoingDown ? LEADING : TRAILING, seconds);
    const isStill =
      Math.abs(top.to - top.at) + Math.abs(bottom.to - bottom.at) < CLOSE_ENOUGH &&
      Math.abs(top.speed) + Math.abs(bottom.speed) < SLOW_ENOUGH;
    if (isStill) {
      rest(top);
      rest(bottom);
    }
    this.#paint();
    this.#frame = isStill ? 0 : requestAnimationFrame(this.#step);
  };

  #paint() {
    const height = this.#pill.parentElement?.scrollHeight ?? 0;
    const [top, bottom] = [this.#top.at.toFixed(2), (height - this.#bottom.at).toFixed(2)];
    this.#pill.style.height = `${height}px`;
    this.#pill.style.clipPath = `inset(${top}px 0 ${bottom}px 0 round 10px)`;
  }
}
