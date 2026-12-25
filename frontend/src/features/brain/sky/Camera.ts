import type { Star } from './Graph.ts';

const FLIGHT_MS = 900;
const TURNING = 0.00025;

export interface Point {
  x: number;
  y: number;
}
interface View extends Point {
  zoom: number;
}
interface Flight {
  from: View;
  to: View;
  startedAt: number;
}

const between = (low: number, value: number, high: number) => Math.min(high, Math.max(low, value));

export class Camera {
  width = 0;
  height = 0;
  #view: View = { x: 0, y: 0, zoom: 1 };
  #angle = 0;
  #flight: Flight | null = null;

  get zoom() {
    return this.#view.zoom;
  }
  get dotScale() {
    return between(0.7, this.zoom, 1.6);
  }

  toScreen = ({ x, y }: Point): Point => {
    const cos = Math.cos(this.#angle);
    const sin = Math.sin(this.#angle);
    return {
      x: this.width / 2 + this.#view.x + (x * cos - y * sin) * this.zoom,
      y: this.height / 2 + this.#view.y + (x * sin + y * cos) * this.zoom,
    };
  };

  toWorld(point: Point): Point {
    const cos = Math.cos(-this.#angle);
    const sin = Math.sin(-this.#angle);
    const { x, y } = this.#unzoomed(point);
    return { x: x * cos - y * sin, y: x * sin + y * cos };
  }

  #unzoomed({ x, y }: Point): Point {
    return {
      x: (x - this.width / 2 - this.#view.x) / this.zoom,
      y: (y - this.height / 2 - this.#view.y) / this.zoom,
    };
  }

  turn() {
    this.#angle += TURNING;
  }

  move(x: number, y: number) {
    this.#view.x += x;
    this.#view.y += y;
  }

  zoomAt(point: Point, wheel: number) {
    const world = this.toWorld(point);
    this.#view.zoom = between(0.3, this.zoom * Math.exp(-wheel * 0.0015), 4);
    const moved = this.toScreen(world);
    this.move(point.x - moved.x, point.y - moved.y);
  }

  fit(stars: Star[]) {
    const dots = stars.filter(star => star.type !== 'bot');
    const middle = {
      x: dots.reduce((sum, { x }) => sum + x, 0) / (dots.length || 1),
      y: dots.reduce((sum, { y }) => sum + y, 0) / (dots.length || 1),
    };
    const distances = dots.map(({ x, y }) => Math.hypot(x - middle.x, y - middle.y)).sort((a, b) => a - b);
    const radius = dots.length ? distances[Math.floor(distances.length * 0.9)] || 100 : 200;
    const zoom = between(0.3, Math.min(this.width - 320, this.height - 300) / (radius * 2.25), 1.6);
    this.#view = { x: -middle.x * zoom, y: -middle.y * zoom + 10, zoom };
  }

  flyTo(stars: Star[]) {
    if (!stars.length) return;
    const points = stars.map(star => this.#unzoomed(this.toScreen(star)));
    const left = Math.min(...points.map(({ x }) => x));
    const right = Math.max(...points.map(({ x }) => x));
    const top = Math.min(...points.map(({ y }) => y));
    const bottom = Math.max(...points.map(({ y }) => y));
    const fitting = Math.min(
      (this.width - 160) / (right - left + 1),
      (this.height - 280) / (bottom - top + 1),
    );
    const zoom = between(0.6, fitting, 2.2);
    const to = { zoom, x: (-(left + right) / 2) * zoom, y: (-(top + bottom) / 2) * zoom - 20 };
    this.#flight = { from: { ...this.#view }, to, startedAt: performance.now() };
  }

  fly(time: number) {
    if (!this.#flight) return;
    const { from, to, startedAt } = this.#flight;
    const share = Math.min(1, (time - startedAt) / FLIGHT_MS);
    const eased = 1 - Math.pow(1 - share, 3);
    const along = (key: keyof View) => from[key] + (to[key] - from[key]) * eased;
    this.#view = { x: along('x'), y: along('y'), zoom: along('zoom') };
    if (share >= 1) this.#flight = null;
  }
}
