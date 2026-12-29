import type { PointerMood, PointerSpot } from './bridge.ts';
import {
  alongFlight,
  shareOf,
  splashPath,
  TRAIL_MS,
  trailPaths,
  wanderAt,
  type Flight,
  type Inked,
} from './pointerPath.ts';

const SPLASH_MS = 420;
const WIDENS_MS = 400;
const STEADY_FRAME_MS = 32;

export interface PointerFrame {
  x: number;
  y: number;
  tilt: number;
  scale: number;
  trail: string[];
  splash: string;
  splashShare: number;
}

export class PointerMotion {
  #flight: Flight | null = null;
  #mood: PointerMood = 'move';
  #moodSince = 0;
  #splashAt = -Infinity;
  #width = 0;
  #drawnAt = 0;
  #trail: Inked[] = [];
  readonly #isCalm: () => boolean;

  constructor(isCalm: () => boolean) {
    this.#isCalm = isCalm;
  }

  go({ x, y, mood = 'move', glide = 0, from }: PointerSpot, now: number) {
    const start = from ?? (this.#flight && this.#place(this.#flight, now)) ?? { x, y };
    const isFlying = this.#flight && shareOf(this.#flight, now) < 1;
    const isSameSpot = this.#flight?.to.x === x && this.#flight.to.y === y;
    if (!(isSameSpot && (isFlying || !glide)))
      this.#flight = {
        from: { x: start.x, y: start.y },
        to: { x, y },
        startedAt: now,
        ms: this.#isCalm() ? 0 : glide,
      };
    if (from) this.#trail = [];
    if (mood !== this.#mood) this.#moodSince = now;
    this.#mood = mood;
    if (mood === 'press') this.#splashAt = now + (this.#isCalm() ? 0 : glide);
  }

  forget() {
    this.#flight = null;
    this.#trail = [];
    this.#splashAt = -Infinity;
    this.#width = 0;
  }

  isDue(now: number) {
    const isSteady = this.#mood === 'think' && !!this.#flight && shareOf(this.#flight, now) >= 1;
    return !isSteady || now - this.#drawnAt >= STEADY_FRAME_MS;
  }

  isMoving(now: number) {
    if (!this.#flight) return false;
    if (shareOf(this.#flight, now) < 1 || now < this.#splashAt + SPLASH_MS) return true;
    return !this.#isCalm() && (this.#mood === 'think' || this.#width > 0 || this.#trail.length > 1);
  }

  draw(now: number): PointerFrame | null {
    if (!this.#flight) return null;
    this.#widen(now);
    this.#drawnAt = now;
    const { x, y, tilt } = this.#place(this.#flight, now);
    this.#leaveInk(x, y, now);
    const share = (now - this.#splashAt) / SPLASH_MS;
    const isSplashing = share >= 0 && share < 1;
    const pressed = isSplashing ? Math.sin(Math.min(1, share * 2) * Math.PI) : 0;
    return {
      x,
      y,
      tilt,
      scale: 1 - pressed * 0.2,
      trail: trailPaths(this.#trail, now),
      splash: isSplashing && !this.#isCalm() ? splashPath(this.#flight.to, share) : '',
      splashShare: isSplashing ? share : 1,
    };
  }

  #place(flight: Flight, now: number) {
    const at = alongFlight(flight, now);
    const drift = wanderAt(now, this.#width);
    return { x: at.x + drift.x, y: at.y + drift.y, tilt: at.tilt };
  }

  #widen(now: number) {
    const passed = this.#drawnAt ? Math.min(100, now - this.#drawnAt) : 0;
    const isWandering = this.#mood === 'think' && now - this.#moodSince > WIDENS_MS && !this.#isCalm();
    const by = (passed / WIDENS_MS) * (isWandering ? 1 : -2);
    this.#width = Math.min(1, Math.max(0, this.#width + by));
  }

  #leaveInk(x: number, y: number, now: number) {
    if (this.#isCalm()) return;
    const last = this.#trail.at(-1);
    const hasMoved = !last || Math.hypot(last.x - x, last.y - y) > 0.5;
    if (hasMoved) this.#trail.push({ x, y, at: now });
    this.#trail = this.#trail.filter(({ at }) => now - at <= TRAIL_MS);
  }
}
