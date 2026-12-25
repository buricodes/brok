import { HangingStore } from '../hanging/HangingStore.ts';
import { Springs } from '../hanging/Springs.ts';
import { notch } from '../state/NotchStore.ts';
import { dipShape, NOTCH_HEIGHT, SLOPE } from './dipShape.ts';
import { peekInk } from './peekWords.ts';

const DEEP = 26;
const SHALLOW = 10;
const ROOM = 20;
const SINK_MS = 110;
const JUST_OPENED_MS = 450;
const TINT_HALF = 150;
const USUAL_WIDTH = 300;

export interface DipParts {
  path: SVGPathElement;
  inside: HTMLElement;
  tint: HTMLElement;
}
export interface Spot {
  key: string;
  x: number;
}

export class Peek extends HangingStore<string> {
  parts: DipParts | null = null;
  private spot: Spot | null = null;
  private line: HTMLElement | null = null;
  private restWidth = USUAL_WIDTH;
  private isMoving = false;
  private openedAt = 0;
  private sinking: ReturnType<typeof setTimeout> | undefined;
  private readonly springs = new Springs({ width: 0, center: 0, dipWidth: 0, depth: 0 }, isMoving =>
    this.paint(isMoving),
  );

  get key() {
    return this.spot?.key ?? '';
  }
  get wasJustOpened() {
    return Date.now() - this.openedAt < JUST_OPENED_MS;
  }
  noteOpened() {
    this.openedAt = Date.now();
    this.close();
  }

  show(spot: Spot, restWidth: number) {
    const isSame = this.key === spot.key;
    if (!this.spot) this.arrive(restWidth);
    this.spot = spot;
    if (isSame) return this.aim();
    this.sinkForMove();
    this.line = null;
    this.add(spot.key);
  }

  close() {
    if (!this.spot) return;
    this.spot = null;
    this.line = null;
    this.isMoving = false;
    clearTimeout(this.sinking);
    document.body.dataset.peek = '0';
    this.leave();
    this.aim();
  }

  refresh() {
    if (!this.spot) return;
    const { key } = this.spot;
    const ears = [...document.querySelectorAll<HTMLElement>('#notch [data-peek]')];
    const ear = ears.find(each => each.dataset.peek === key);
    if (!ear || !peekInk(notch.state, key)) return this.close();
    const { left, right } = ear.getBoundingClientRect();
    this.show({ key, x: (left + right) / 2 }, this.restWidth);
  }

  holds(x: number, y: number, top: number) {
    if (!this.spot) return false;
    const isUnder = y > top + NOTCH_HEIGHT - 4 && y < top + NOTCH_HEIGHT + DEEP + 6;
    const across = Math.abs(x - this.springs.goal('center'));
    return isUnder && across < this.springs.goal('dipWidth') / 2 + SLOPE / 2;
  }

  onLaidOut = (line: HTMLElement) => {
    this.line = line;
    this.aim();
  };

  private arrive(restWidth: number) {
    this.restWidth = restWidth;
    this.springs.jump('width', restWidth);
    document.body.dataset.peek = '1';
  }

  private sinkForMove() {
    clearTimeout(this.sinking);
    this.isMoving = !!this.line && this.springs.now('depth') > SHALLOW;
    if (!this.isMoving) return;
    this.sinking = setTimeout(() => {
      this.isMoving = false;
      this.aim();
    }, SINK_MS);
  }

  private aim() {
    const { springs, spot, line } = this;
    if (!spot) {
      springs.aim('depth', 0);
      springs.aim('width', this.restWidth);
      return springs.wake();
    }
    if (!line) return;
    const width = line.offsetWidth;
    const whole = Math.max(this.restWidth, width + SLOPE * 2 + ROOM * 2);
    const room = whole / 2 - ROOM - SLOPE - width / 2;
    const middle = innerWidth / 2;
    const center = Math.max(middle - room, Math.min(middle + room, spot.x));
    springs.aim('depth', this.isMoving ? SHALLOW : DEEP);
    springs.aim('dipWidth', width);
    springs.aim('width', whole);
    springs.aim('center', center);
    line.style.left = `${center}px`;
    if (springs.now('depth') < 2) {
      springs.jump('center');
      springs.jump('dipWidth');
    }
    if (this.parts) this.parts.tint.style.color = peekInk(notch.state, spot.key);
    springs.wake();
  }

  private paint(isMoving: boolean) {
    if (!this.parts) return;
    const { path, inside, tint } = this.parts;
    const { now } = this.springs;
    const depth = Math.max(0, now('depth'));
    const shape = dipShape({
      middle: innerWidth / 2,
      width: now('width'),
      center: now('center'),
      dipWidth: now('dipWidth'),
      depth,
    });
    path.setAttribute('d', shape);
    inside.style.clipPath = `path("${shape}")`;
    tint.style.transform = `translate(${now('center') - TINT_HALF}px, ${NOTCH_HEIGHT - 0.5}px)`;
    tint.style.opacity = String(Math.min(1, depth / DEEP) ** 2);
    if (!isMoving && !this.spot) this.hide();
  }
}

export const peek = new Peek();
