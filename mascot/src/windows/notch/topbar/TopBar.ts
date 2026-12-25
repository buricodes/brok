import { Store } from '@/lib/Store.ts';
import { mac } from '../bridge.ts';
import { HangingStore } from '../hanging/HangingStore.ts';
import { Springs } from '../hanging/Springs.ts';
import { notch } from '../state/NotchStore.ts';
import { barInk } from './barInk.ts';
import { keyOf, kindOf } from './barItems.ts';
import { dropShape, SLOPE } from './dropShape.ts';
import type { Power } from './power.ts';
import type { BarItem, BarNews } from './types.ts';

const DEEP = 28;
const SHALLOW = 11;
const HIDDEN_TOP = -4;
const SINK_MS = 110;
const LEAVE_MS = 220;
const LEAST_WAIT_MS = 140;
const AFTER_BAR_MS = 550;
const LOOK_EVERY_MS = 1500;
const TINT_HALF = 150;

export interface DropParts {
  path: SVGPathElement;
  inside: HTMLElement;
  tint: HTMLElement;
  hang: HTMLElement;
}
interface TopBarState {
  bar: BarNews;
  power: Power | null;
  time: number;
}

const NO_BAR: BarNews = { shown: false, items: [], x: 0, y: 0, height: 32, sound: null, music: null };

export class TopBar extends Store<TopBarState> {
  readonly hanging = new HangingStore<string>();
  parts: DropParts | null = null;
  isHeld = false;
  private key = '';
  private line: HTMLElement | null = null;
  private isMoving = false;
  private isGrabbed = false;
  private barShownAt = -Infinity;
  private lookedAt = 0;
  private toldWidth = 0;
  private waitingKey = '';
  private showing: ReturnType<typeof setTimeout> | undefined;
  private leaving: ReturnType<typeof setTimeout> | undefined;
  private sinking: ReturnType<typeof setTimeout> | undefined;
  private readonly springs = new Springs({ center: 0, width: 0, depth: 0, top: 33 }, isMoving =>
    this.paint(isMoving),
  );

  constructor() {
    super({ bar: NO_BAR, power: null, time: Date.now() });
  }

  get isOpen() {
    return !!this.key;
  }
  findItem = (key: string) => this.state.bar.items.find(item => keyOf(item) === key);

  take = (given: BarNews) => {
    const { bar } = this.state;
    if (given.shown && !bar.shown) this.barShownAt = performance.now();
    const sound = this.isHeld && bar.sound && given.sound ? bar.sound : given.sound;
    const items = given.items.length ? given.items : bar.items;
    this.set({ ...this.state, bar: { ...given, sound, items }, time: Date.now() });
    if (this.key && bar.shown !== given.shown) this.aim();
    this.point(given.x, given.y);
  };
  setPower = (power: Power) => this.set({ ...this.state, power });
  tick = () => {
    if (!this.key || this.isHeld) return;
    this.set({ ...this.state, time: Date.now() });
    this.askForMore();
  };
  setLevel(level: number) {
    const { bar } = this.state;
    if (bar.sound) this.set({ ...this.state, bar: { ...bar, sound: { ...bar.sound, level, muted: false } } });
    mac().topBar('level', level);
  }

  settle(isClosed: boolean, width: number) {
    if (!isClosed) return this.close();
    if (this.state.bar.mac || width === this.toldWidth) return;
    this.toldWidth = width;
    mac().topBar('width', width);
  }

  point(x: number, y: number) {
    if (this.isHeld) return;
    const { bar } = this.state;
    if (notch.state.news.mac || bar.menu) return this.close();
    if (this.holds(x, y)) {
      this.stay();
      return this.grab(true);
    }
    this.grab(false);
    const item = bar.shown && y <= bar.height ? this.itemAt(x) : undefined;
    if (item) return this.pointAt(item);
    this.stopWaiting();
    if (!bar.shown) return this.close();
    if (this.key) this.leaving ??= setTimeout(this.close, LEAVE_MS);
  }

  close = () => {
    this.stay();
    if (!this.key) return;
    this.key = '';
    this.line = null;
    this.isMoving = false;
    clearTimeout(this.sinking);
    this.hanging.leave();
    this.grab(false);
    this.aim();
  };

  onLaidOut = (line: HTMLElement) => {
    this.line = line;
    this.aim();
  };

  private itemAt = (x: number) =>
    this.state.bar.items.find(item => x >= item.x - 3 && x < item.x + item.w + 5);
  private holds(x: number, y: number) {
    const { height } = this.state.bar;
    if (!this.key || y <= height || y >= height + DEEP + 6) return false;
    const across = Math.abs(x - this.springs.goal('center'));
    return across < this.springs.goal('width') / 2 + SLOPE / 2;
  }
  private grab(isGrabbed: boolean) {
    if (isGrabbed === this.isGrabbed) return;
    this.isGrabbed = isGrabbed;
    mac().setInteractive(isGrabbed);
  }
  private stay() {
    clearTimeout(this.leaving);
    this.leaving = undefined;
    this.stopWaiting();
  }
  private stopWaiting() {
    clearTimeout(this.showing);
    this.waitingKey = '';
  }

  private pointAt(item: BarItem) {
    clearTimeout(this.leaving);
    this.leaving = undefined;
    const key = keyOf(item);
    if (key === this.key || key === this.waitingKey) return;
    this.stopWaiting();
    this.waitingKey = key;
    const sinceBar = this.barShownAt + AFTER_BAR_MS - performance.now();
    this.showing = setTimeout(() => this.open(key), this.key ? 0 : Math.max(LEAST_WAIT_MS, sinceBar));
  }

  private open(key: string) {
    this.waitingKey = '';
    clearTimeout(this.sinking);
    this.isMoving = !!this.key && this.springs.now('depth') > SHALLOW;
    if (this.isMoving)
      this.sinking = setTimeout(() => {
        this.isMoving = false;
        this.aim();
      }, SINK_MS);
    this.key = key;
    this.line = null;
    this.hanging.add(key);
    this.askForMore();
  }

  private askForMore() {
    const item = this.findItem(this.key);
    if (!item || Date.now() - this.lookedAt <= LOOK_EVERY_MS) return;
    const kind = kindOf(item);
    const isSound = kind === 'sound' || (kind === 'controlcenter' && this.state.bar.sound);
    if (kind !== 'now-playing' && !isSound) return;
    this.lookedAt = Date.now();
    mac().topBar('look', isSound ? 'sound' : 'music');
  }

  private aim() {
    const { springs, key, line, parts } = this;
    const { bar, power } = this.state;
    springs.aim('top', bar.shown ? bar.height : HIDDEN_TOP);
    if (springs.now('depth') < 2) springs.jump('top');
    if (!key) springs.aim('depth', 0);
    if (key && line) {
      const item = this.findItem(key);
      const width = line.offsetWidth;
      const side = width / 2 + 18;
      springs.aim('depth', this.isMoving ? SHALLOW : DEEP);
      springs.aim('width', width);
      if (item) springs.aim('center', Math.max(side, Math.min(innerWidth - side, item.x + item.w / 2)));
      line.style.left = `${springs.goal('center')}px`;
      if (parts) parts.hang.style.top = `${bar.height}px`;
      if (parts && item) parts.tint.style.color = barInk(item, bar, power);
      if (springs.now('depth') < 2) {
        springs.jump('center');
        springs.jump('width');
      }
    }
    springs.wake();
  }

  private paint(isMoving: boolean) {
    if (!this.parts) return;
    const { path, inside, tint } = this.parts;
    const { now } = this.springs;
    const { height: barHeight } = this.state.bar;
    const depth = Math.max(0, now('depth'));
    const place = { center: now('center'), width: now('width'), depth, top: now('top'), barHeight };
    const shape = dropShape(place);
    path.setAttribute('d', shape);
    inside.style.clipPath = shape ? `path("${shape}")` : 'inset(50%)';
    tint.style.transform = `translate(${place.center - TINT_HALF}px, ${barHeight - 0.5}px)`;
    tint.style.opacity = String(Math.min(1, depth / DEEP) ** 2);
    if (!isMoving && !this.key) this.hanging.hide();
  }
}

export const topBar = new TopBar();
