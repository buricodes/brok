import type { Rectangle } from 'electron';
import { askMacLater } from '../native/index.ts';
import type { BarIcon } from '../native/types.ts';
import { prefs } from '../prefs/index.ts';
import { findPlayer, readMusic } from './music.ts';
import { readSound } from './sound.ts';

const READ_EVERY_MS = 2500;
const HALF_AN_ICON = 4;

const bar: { items: BarIcon[]; menus: BarIcon[] } = { items: [], menus: [] };
let readAt = 0;
let isReading = false;

export const barIcons = () => bar;

export function iconsOn({ x, width }: Rectangle, found: { items?: BarIcon[]; menus?: BarIcon[] }) {
  const { items = [], menus = [] } = found;
  const end = x + width;
  return {
    items: items
      .filter(icon => icon.x >= x && icon.x + HALF_AN_ICON < end)
      .map(icon => ({ ...icon, x: Math.round(icon.x - x), w: Math.round(icon.w) })),
    menus: menus
      .filter(menu => menu.x >= x && menu.x < end)
      .map(menu => ({ x: Math.round(menu.x - x), w: Math.round(menu.w) })),
  };
}

export async function readIcons(bounds: Rectangle) {
  if (isReading || Date.now() - readAt < READ_EVERY_MS) return;
  isReading = true;
  try {
    const { items, menus } = iconsOn(bounds, await askMacLater('barItems'));
    bar.items = items;
    if (menus.length) bar.menus = menus;
    readAt = Date.now();
    await readSound();
    await findPlayer();
    if (prefs.musicOk) readMusic().catch(() => {});
  } catch {
  } finally {
    isReading = false;
  }
}
