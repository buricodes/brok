import type { Frame, Point } from './motion.ts';

const SECONDS = 0.55;
const RAYS = 12;

export class Sparks {
  #part: SVGPathElement;
  #start = -Infinity;
  #at: Point = { x: 0, y: 0 };
  #radius = 0;

  constructor(part: SVGPathElement) {
    this.#part = part;
  }

  light(at: Point, radius: number, time: number) {
    this.#start = time;
    this.#at = at;
    this.#radius = radius;
  }

  draw({ time, isStill }: Frame) {
    const done = (time - this.#start) / SECONDS;
    const isFlying = done > 0 && done < 1 && !isStill;
    this.#part.setAttribute('d', isFlying ? this.#rays(done) : '');
    this.#part.setAttribute('opacity', String(1 - Math.min(1, Math.max(0, done))));
  }

  #rays(done: number) {
    const from = this.#radius + 44 * (1 - (1 - done) ** 3);
    const to = from + 12 * (1 - done);
    return Array.from({ length: RAYS }, (_, ray) => {
      const angle = (ray / RAYS) * Math.PI * 2;
      const at = (far: number) =>
        `${this.#at.x + Math.cos(angle) * far} ${this.#at.y + Math.sin(angle) * far}`;
      return `M${at(from)}L${at(to)}`;
    }).join('');
  }
}
