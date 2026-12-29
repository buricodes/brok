import type { Mood } from '../mood.ts';
import type { FacePlace } from '../stageLayout.ts';
import { towards, type Frame } from './motion.ts';

const PARTY_SECONDS = 1.6;
const GULP_SECONDS = 0.1;
const GULP_AGAIN_SECONDS = 0.2;
const BLINK_EVERY = 3.7;
const BLINK_SECONDS = 0.13;
const DRAWN_RADIUS = 14;

export interface FaceParts {
  halo: SVGCircleElement;
  face: SVGGElement;
  eyes: SVGGElement | null;
}

export class FaceMotion {
  #parts: FaceParts;
  #tilt = 0;
  #size = 0.4;
  #lid = 1;
  #gaze = 0;
  #partySince: number | null = null;
  #gulpedAt = -Infinity;

  constructor(parts: FaceParts) {
    this.#parts = parts;
  }

  gulp(time: number) {
    if (time - this.#gulpedAt > GULP_AGAIN_SECONDS) this.#gulpedAt = time;
  }

  joinParty(isParty: boolean, time: number) {
    const starts = isParty && this.#partySince === null;
    if (starts) this.#partySince = time;
    if (!isParty) this.#partySince = null;
    return starts;
  }

  draw(mood: Mood, shakes: [number, number], { x, y, radius }: FacePlace, frame: Frame) {
    const { time, isStill } = frame;
    const loudest = Math.max(...shakes);
    const swing = mood.isSwaying ? Math.sin(time * 2.4) * 7 : Math.sin(time * 1.3) * 2;
    const pulled = (shakes[1] - shakes[0]) * 6;
    const gulp = time - this.#gulpedAt < GULP_SECONDS ? 0.16 : 0;
    this.#tilt = towards(this.#tilt, (mood.tilt ?? 0) + (isStill ? 0 : swing + pulled), 9, frame);
    this.#size = towards(this.#size, (mood.size ?? 1) + loudest * 0.05 + gulp, 14, frame);
    this.#lid = towards(this.#lid, mood.lid ?? 1, 10, frame);
    this.#gaze = towards(this.#gaze, mood.gaze ?? 0, 10, frame);
    const blink = !isStill && time % BLINK_EVERY < BLINK_SECONDS ? 0.1 : 1;
    const { halo, face, eyes } = this.#parts;
    face.setAttribute(
      'transform',
      `translate(${x + (mood.lean ?? 0)} ${y - this.#hop(radius, frame)}) rotate(${this.#tilt}) scale(${(radius / DRAWN_RADIUS) * this.#size}) translate(-20 -20)`,
    );
    eyes?.setAttribute(
      'transform',
      `translate(${this.#gaze} 0) translate(20 17) scale(1 ${this.#lid * blink}) translate(-20 -17)`,
    );
    halo.setAttribute('cx', String(x));
    halo.setAttribute('cy', String(y));
    halo.setAttribute('r', String(radius * (1.15 + loudest * 0.7)));
  }

  #hop(radius: number, { time, isStill }: Frame) {
    if (this.#partySince === null || isStill) return 0;
    const since = time - this.#partySince;
    if (since >= PARTY_SECONDS) return 0;
    return Math.abs(Math.sin(since * 6)) * (1 - since / PARTY_SECONDS) * radius * 0.5;
  }
}
