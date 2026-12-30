import type { NativeImage } from 'electron';
import type { Frame } from '../native/types.ts';

const LEAST_SIDE = 8;
const ENLARGED_TO = 1100;

function sharedBy(one: Frame, other: Frame): Frame | null {
  const x = Math.max(one.x, other.x);
  const y = Math.max(one.y, other.y);
  const w = Math.min(one.x + one.w, other.x + other.w) - x;
  const h = Math.min(one.y + one.h, other.y + other.h) - y;
  return w >= LEAST_SIDE && h >= LEAST_SIDE ? { x, y, w, h } : null;
}

export function cutOut(image: NativeImage, shown: Frame, wanted: Frame) {
  const area = sharedBy(shown, wanted);
  if (!area) return null;
  const size = image.getSize();
  const perPoint = { x: size.width / shown.w, y: size.height / shown.h };
  const cut = image.crop({
    x: Math.round((area.x - shown.x) * perPoint.x),
    y: Math.round((area.y - shown.y) * perPoint.y),
    width: Math.round(area.w * perPoint.x),
    height: Math.round(area.h * perPoint.y),
  });
  const { width, height } = cut.getSize();
  const grows = ENLARGED_TO / Math.max(width, height);
  const picture = grows > 1 ? cut.resize({ width: Math.round(width * grows), quality: 'best' }) : cut;
  return { picture, area };
}
