import { FACE_COLORS, modelOf, numberFrom, type Look } from '@shared/faces/index.ts';
import { MascotMotion, type MascotSeen } from './MascotMotion.ts';
import { MascotPainter } from './MascotPainter.ts';
import type { MascotMood } from './moods.ts';

export interface MascotWish extends Look {
  key: string;
  mood: MascotMood;
  lid: number;
  isStill: boolean;
}
interface GazingBox extends HTMLElement {
  gaze?: [x: number, y: number];
}
interface Actor {
  wish: MascotWish;
  motion: MascotMotion;
  context: CanvasRenderingContext2D;
  isStale: boolean;
}

export const BLEED = 1.4;
const FRAME_MS = 32;
const REST_MS = 1000;
const LEAST_REST_MS = 16;
const LONGEST_STEP = 0.1;
const MOUSE_IS_NEWS_MS = 2500;
const GAZE_REACH = 240;
const NEAR_REACH = 60;
const TOO_SMALL_TO_MOVE = 18;
const LARGE = 100;
const SHARPNESS = 1.2;
const MOST_PIXELS = 1200;
const WHITE = '#f2f2f2';
const PLAIN_COLOR = /^#[\da-f]{6}$/i;

const motionless = matchMedia('(prefers-reduced-motion: reduce)');

export class MascotStage {
  isResting = () => false;
  seesMouseAt: (x: number, y: number) => boolean = () => true;
  #painter: MascotPainter | null = null;
  #actors = new Map<HTMLCanvasElement, Actor>();
  #leaving = new Map<string, MascotMotion>();
  #mouse = { x: 0, y: 0, at: -Infinity };
  #voice = 0;
  #timer = 0;
  #request = 0;
  #lastAt = 0;
  #sizes = new ResizeObserver(changes => {
    for (const { target } of changes) this.#makeStale(target as HTMLCanvasElement);
  });

  constructor() {
    addEventListener('pointermove', event => this.#follow(event));
    addEventListener('focus', () => this.#wake());
    document.addEventListener('visibilitychange', () => this.#wake());
  }

  setVoice(level: number) {
    this.#voice = level;
  }

  add(canvas: HTMLCanvasElement, wish: MascotWish) {
    const context = canvas.getContext('2d');
    if (!context) return () => undefined;
    const motion = this.#leaving.get(wish.key) ?? new MascotMotion(numberFrom(wish.key));
    this.#leaving.delete(wish.key);
    this.#actors.set(canvas, { wish, motion, context, isStale: true });
    this.#sizes.observe(canvas);
    this.#wake();
    return () => this.#remove(canvas);
  }

  change(canvas: HTMLCanvasElement, wish: MascotWish) {
    const actor = this.#actors.get(canvas);
    if (!actor) return;
    actor.wish = wish;
    this.#makeStale(canvas);
  }

  #remove(canvas: HTMLCanvasElement) {
    const actor = this.#actors.get(canvas);
    if (!actor) return;
    this.#actors.delete(canvas);
    this.#sizes.unobserve(canvas);
    if (actor.wish.isStill) return;
    const { key } = actor.wish;
    this.#leaving.set(key, actor.motion);
    setTimeout(() => {
      if (this.#leaving.get(key) === actor.motion) this.#leaving.delete(key);
    }, REST_MS);
  }

  #makeStale(canvas: HTMLCanvasElement) {
    const actor = this.#actors.get(canvas);
    if (!actor) return;
    actor.isStale = true;
    this.#wake();
  }

  #follow({ clientX, clientY }: MouseEvent) {
    if (!this.seesMouseAt(clientX, clientY)) return;
    const wasNews = this.#isMouseNews(performance.now());
    this.#mouse = { x: clientX, y: clientY, at: performance.now() };
    if (!wasNews) this.#wake();
  }

  #isMouseNews(now: number) {
    return now - this.#mouse.at < MOUSE_IS_NEWS_MS;
  }

  #wake() {
    clearTimeout(this.#timer);
    this.#timer = 0;
    this.#request ||= requestAnimationFrame(now => this.#drawAll(now));
  }

  #rest(ms: number) {
    clearTimeout(this.#timer);
    this.#timer = window.setTimeout(() => this.#wake(), ms);
  }

  #drawAll(now: number) {
    this.#request = 0;
    if (document.hidden || !this.#actors.size) return;
    const seconds = Math.min(LONGEST_STEP, (now - this.#lastAt) / 1000);
    this.#lastAt = now;
    let nextNews = Infinity;
    let isMoving = false;
    for (const [canvas, actor] of this.#actors) {
      if (!this.#draws(actor)) continue;
      const frame = canvas.getBoundingClientRect();
      if (!frame.width || frame.bottom < 0 || frame.top > innerHeight) continue;
      this.#draw(canvas, actor, frame, seconds, now);
      if (this.#isFrozen(actor, canvas)) continue;
      isMoving ||= actor.motion.isMoving;
      nextNews = Math.min(nextNews, actor.motion.secondsToNews * 1000);
    }
    if (this.isResting()) return;
    if (isMoving || this.#isMouseNews(now)) this.#rest(FRAME_MS - LEAST_REST_MS);
    else this.#rest(Math.max(LEAST_REST_MS, Math.min(REST_MS, nextNews)));
  }

  #draws(actor: Actor) {
    return actor.isStale || (!actor.wish.isStill && !motionless.matches && !this.isResting());
  }

  #isFrozen({ wish }: Actor, canvas: HTMLCanvasElement) {
    const isTiny = canvas.clientWidth / BLEED < TOO_SMALL_TO_MOVE && wish.mood === 'idle';
    return wish.isStill || isTiny || motionless.matches || this.isResting();
  }

  #draw(canvas: HTMLCanvasElement, actor: Actor, frame: DOMRect, seconds: number, now: number) {
    const isFrozen = this.#isFrozen(actor, canvas);
    if (isFrozen && !actor.isStale) return;
    const painter = this.#paint();
    const { wish, motion, context } = actor;
    const size = canvas.clientWidth;
    const pixels = Math.min(MOST_PIXELS, Math.round(size * devicePixelRatio * SHARPNESS));
    if (!pixels) return;
    const mascot = modelOf(wish.shape);
    const seen: MascotSeen = {
      mood: wish.mood,
      lid: wish.lid,
      smiles: painter.smiles(mascot),
      isLarge: size / BLEED >= LARGE && !isFrozen,
      voice: this.#voice,
      gaze: isFrozen ? null : this.#gazeFrom(canvas, frame, now),
    };
    const wasMoving = motion.isMoving || actor.isStale || !!seen.gaze;
    const pose = isFrozen ? new MascotMotion(0).settle(seen) : motion.step(seconds, seen);
    if (!wasMoving && !motion.isMoving) return;
    if (canvas.width !== pixels) canvas.width = canvas.height = pixels;
    const color = FACE_COLORS[wish.color] ?? (PLAIN_COLOR.test(wish.color) ? wish.color : WHITE);
    painter.draw(context, { mascot, color, size: size / BLEED, pixels }, pose);
    actor.isStale = false;
  }

  #paint() {
    if (!this.#painter || this.#painter.isLost) this.#painter = new MascotPainter();
    return this.#painter;
  }

  #gazeFrom(canvas: HTMLCanvasElement, frame: DOMRect, now: number) {
    const spot = (canvas.parentElement as GazingBox | null)?.gaze;
    const isNews = this.#isMouseNews(now);
    if (!spot && !isNews) return null;
    const [x, y] = spot ?? [this.#mouse.x, this.#mouse.y];
    const across = x - frame.left - frame.width / 2;
    const up = frame.top + frame.height / 2 - y;
    const reach = Math.max(spot ? NEAR_REACH : GAZE_REACH, Math.hypot(across, up));
    return { x: across / reach, y: up / reach };
  }
}
