import { desktopCapturer, systemPreferences } from 'electron';
import type { NativeImage } from 'electron';
import type { MacApp } from '../native/types.ts';
import { OFF_LIMITS } from './limits.ts';
import type { Tools } from './types.ts';

const WIDTH = 240;
const HEIGHT = 160;
const BYTES_PER_PIXEL = 4;
const CLEARLY_DIFFERENT = 24;
const FEW_PIXELS = 0.004;

export interface Glimpse {
  pid: number;
  pixels: Buffer;
}

const glimpseOf = (pid: number, image: NativeImage): Glimpse => ({
  pid,
  pixels: image.resize({ width: WIDTH, height: HEIGHT }).toBitmap(),
});

export function looksDifferent(one: Glimpse, other: Glimpse) {
  if (one.pid !== other.pid || one.pixels.length !== other.pixels.length) return true;
  let different = 0;
  for (const [at, value] of one.pixels.entries())
    if (Math.abs(value - other.pixels.readUInt8(at)) > CLEARLY_DIFFERENT) different++;
  return different / (one.pixels.length / BYTES_PER_PIXEL) > FEW_PIXELS;
}

export const SOMETHING_ELSE: Glimpse = { pid: 0, pixels: Buffer.alloc(0) };

function windowIdOf({ askNow, job }: Tools, { pid }: MacApp) {
  const { id } = askNow('windowId', { pid, ...job.window, mine: true });
  if (id) return id;
  const windows = (askNow('screens').screens || []).flatMap(screen => screen.windows || []);
  const frame = windows.find(window => window.pid === pid)?.frame;
  return frame ? askNow('windowId', { pid, ...frame }).id : undefined;
}

export async function takeGlimpse(tools: Tools) {
  const { app } = tools.job;
  if (!app || OFF_LIMITS.has(app.bundleId)) return null;
  if (systemPreferences.getMediaAccessStatus('screen') !== 'granted') return null;
  const id = windowIdOf(tools, app);
  if (!id) return null;
  const thumbnailSize = { width: WIDTH, height: WIDTH };
  const sources = await desktopCapturer.getSources({ types: ['window'], thumbnailSize }).catch(() => []);
  const image = sources.find(source => source.id.startsWith(`window:${id}:`))?.thumbnail;
  return image && !image.isEmpty() ? glimpseOf(app.pid, image) : null;
}
