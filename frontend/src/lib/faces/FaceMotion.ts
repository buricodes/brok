import { numberFrom } from '@shared/faces/index.ts';

export interface Point {
  x: number;
  y: number;
}
export interface FaceSeen {
  center: Point;
  mouse: Point & { at: number };
  gaze?: [x: number, y: number];
  lid: number;
  isWorking: boolean;
}

const NEAR_MS = 2500;
const GLANCE_MS = 1600;
const BLINK_MS = 150;
const STILL = 0.04;
const STILL_SPEED = 0.2;

class Spring {
  value = 0;
  speed = 0;
  private readonly stiffness: number;
  private readonly damping: number;
  constructor(stiffness = 90, damping = 0.72) {
    this.stiffness = stiffness;
    this.damping = damping;
  }
  move(target: number, seconds: number) {
    const pull = this.stiffness * (this.value - target);
    const drag = 2 * this.damping * Math.sqrt(this.stiffness) * this.speed;
    this.speed += (-drag - pull) * seconds;
    this.value += this.speed * seconds;
  }
}

function towards(from: Point, to: Point, reach: number, most: Point): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const distance = Math.hypot(dx, dy) || 1;
  const share = Math.min(1, distance / reach);
  return { x: (dx / distance) * most.x * share, y: (dy / distance) * most.y * share };
}
const randomBetween = (least: number, most: number) => least + Math.random() * (most - least);

export class FaceMotion {
  isMoving = false;
  private readonly seed: number;
  private target: Point = { x: 0, y: 0 };
  private nextGlanceAt = 0;
  private nextBlinkAt: number;
  private blinkStartedAt = 0;
  private readonly x = new Spring();
  private readonly y = new Spring();
  private readonly turn = new Spring(60, 0.6);

  constructor(key: string, now: number) {
    this.seed = numberFrom(key);
    this.nextBlinkAt = now + randomBetween(1500, 5500);
  }

  get wakesAt() {
    return Math.min(this.nextGlanceAt, this.nextBlinkAt);
  }

  step(now: number, seconds: number, seen: FaceSeen) {
    this.lookAround(now, seen);
    this.x.move(this.target.x, seconds);
    this.y.move(this.target.y, seconds);
    this.turn.move(this.target.x * 2.2, seconds);
    const blink = this.blinkAt(now);
    const bob = seen.isWorking ? Math.sin(now / 260 + this.seed) * 1.1 : 0;
    this.isMoving = !!bob || blink.isBlinking || !this.isStill();
    return this.draw(bob, seen.lid * blink.openness);
  }

  private lookAround(now: number, { center, gaze, mouse }: FaceSeen) {
    if (gaze) this.target = towards(center, { x: gaze[0], y: gaze[1] }, 60, { x: 3.2, y: 2.6 });
    else if (now - mouse.at < NEAR_MS) this.target = towards(center, mouse, 240, { x: 3.2, y: 2.4 });
    else if (now > this.nextGlanceAt) this.glance(now);
  }

  private glance(now: number) {
    const looksAhead = Math.random() < 0.35;
    this.target = looksAhead ? { x: 0, y: 0 } : { x: randomBetween(-3, 3), y: randomBetween(-2, 2) };
    const beats = Math.floor(now / GLANCE_MS) + 1 + Math.floor(Math.random() * 3);
    this.nextGlanceAt = beats * GLANCE_MS;
  }

  private blinkAt(now: number) {
    if (now > this.nextBlinkAt) {
      this.blinkStartedAt = now;
      const wait = randomBetween(2500, 7500);
      const isDouble = Math.random() < 0.2;
      this.nextBlinkAt = now + wait - (isDouble ? 2000 : 0);
    }
    const share = this.blinkStartedAt ? (now - this.blinkStartedAt) / BLINK_MS : 2;
    const isBlinking = share < 1;
    return { isBlinking, openness: isBlinking ? 1 - Math.sin(share * Math.PI) * 0.9 : 1 };
  }

  private isStill() {
    const away = Math.abs(this.x.value - this.target.x) + Math.abs(this.y.value - this.target.y);
    const speed = Math.abs(this.x.speed) + Math.abs(this.y.speed) + Math.abs(this.turn.speed);
    return away <= STILL && speed <= STILL_SPEED;
  }

  private draw(bob: number, openness: number) {
    const x = this.x.value;
    const y = this.y.value;
    const width = 1 - Math.min(0.3, Math.abs(x) * 0.07);
    const squeeze = `${(25 * (1 - width)).toFixed(1)} ${(13.8 * (1 - openness)).toFixed(1)}`;
    return {
      body: `translate(${(x * 0.35).toFixed(1)} ${(bob + y * 0.25).toFixed(1)}) rotate(${this.turn.value.toFixed(1)} 20 20)`,
      eyes: `translate(${(x * 1.25).toFixed(1)} ${y.toFixed(1)}) translate(${squeeze}) scale(${width.toFixed(2)} ${openness.toFixed(2)})`,
    };
  }
}
