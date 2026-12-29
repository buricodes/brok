import { ipcMain, screen } from 'electron';
import type { Point } from 'electron';
import type { PointedItem } from '../hands/index.ts';
import { askMac, askMacLater, macHelper } from '../native/index.ts';
import type { Spot } from '../native/types.ts';

const LOOK_EVERY_MS = 300;
const LOOKS_AT_REST = 2;
const ITEMS_KEPT = 5;
const FRESH_MS = 120_000;
const LONGEST_LABEL = 200;

interface Rested extends PointedItem {
  key: string;
}

export class RestingPlaces {
  #items: Rested[] = [];
  #lastKey = '';
  #looks = 0;
  lastSpot: Point | null = null;

  get items(): PointedItem[] {
    return this.#items.map(({ key, ...item }) => item);
  }

  look(spot: Spot, owner: { name?: string; bundleId?: string } = {}, at: Point | null = null) {
    if (spot.own || !spot.label) {
      this.#lastKey = '';
      this.#looks = 0;
      return;
    }
    const { name: app = '', bundleId = '' } = owner;
    const key = `${app}|${spot.role}|${spot.label}`;
    this.#looks = key === this.#lastKey ? this.#looks + 1 : 1;
    this.#lastKey = key;
    if (this.#looks >= LOOKS_AT_REST) this.lastSpot = at;
    if (this.#looks !== LOOKS_AT_REST || this.#items.some(item => item.key === key)) return;
    const label = spot.label.slice(0, LONGEST_LABEL);
    this.#items = [...this.#items, { key, app, bundleId, role: spot.role || '', label }].slice(-ITEMS_KEPT);
  }
}

let places = new RestingPlaces();
let timer: NodeJS.Timeout | undefined;
let stoppedAt = 0;

async function look() {
  if (!macHelper) return;
  try {
    const at = screen.getCursorScreenPoint();
    const spot = await askMacLater('at', at);
    const owner = askMac('running').find(app => app.pid === spot.pid);
    places.look(spot, owner, at);
  } catch {}
}

const isFresh = () => !!timer || Date.now() - stoppedAt < FRESH_MS;

export const pointedLately = () => (places.items.length && isFresh() ? places.items : null);
export const restedAt = () => (isFresh() ? places.lastSpot : null);

export function listenForPointing() {
  ipcMain.on('pointing', (_event, on) => {
    clearInterval(timer);
    timer = undefined;
    if (!on) {
      stoppedAt = Date.now();
      return;
    }
    places = new RestingPlaces();
    timer = setInterval(look, LOOK_EVERY_MS);
    look();
  });
}
