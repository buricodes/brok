import { desktopCapturer, screen, systemPreferences } from 'electron';
import type { NativeImage } from 'electron';
import type { Frame } from '../native/types.ts';
import { OFF_LIMITS } from './limits.ts';
import type { Tools } from './types.ts';

const LONGEST_EDGE = 1960;
const QUALITY = 80;
const PASSWORDS_OPEN =
  'A password app is open on the screen, so no picture was taken. It has to be closed first.';

const asShot = (image: NativeImage, origin: { x: number; y: number }, width: number) => ({
  jpeg: image.toJPEG(QUALITY).toString('base64'),
  ...image.getSize(),
  originX: origin.x,
  originY: origin.y,
  perPixel: width / image.getSize().width,
});

async function windowShot({ askNow, job }: Tools, { x, y, w, h }: Frame) {
  const { id } = askNow('windowId', { pid: job.workingIn.pid, x, y, w, h });
  if (!id) return null;
  const scale = Math.min(2, LONGEST_EDGE / Math.max(w, h));
  const thumbnailSize = { width: Math.round(w * scale), height: Math.round(h * scale) };
  const sources = await desktopCapturer.getSources({ types: ['window'], thumbnailSize }).catch(() => []);
  const image = sources.find(source => source.id.startsWith(`window:${id}:`))?.thumbnail;
  return image && !image.isEmpty() ? asShot(image, { x, y }, w) : null;
}

function displayOf(window: Frame | null) {
  if (!window) return screen.getPrimaryDisplay();
  return screen.getDisplayMatching({
    x: Math.round(window.x),
    y: Math.round(window.y),
    width: Math.round(window.w),
    height: Math.round(window.h),
  });
}

async function displayShot(window: Frame | null) {
  const { id, bounds, size } = displayOf(window);
  const scale = Math.min(1, LONGEST_EDGE / Math.max(size.width, size.height));
  const thumbnailSize = { width: Math.round(size.width * scale), height: Math.round(size.height * scale) };
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize });
  const image = (sources.find(source => source.display_id === String(id)) || sources[0])?.thumbnail;
  if (!image || image.isEmpty()) return { error: 'The screen could not be captured.' };
  return asShot(image, bounds, size.width);
}

export async function shot(tools: Tools) {
  const { askNow, job } = tools;
  if (systemPreferences.getMediaAccessStatus('screen') !== 'granted') return { error: 'screen' };
  if (askNow('onScreen').bundles.some(bundleId => OFF_LIMITS.has(bundleId))) return { error: PASSWORDS_OPEN };
  const own = job.window && job.app ? await windowShot(tools, job.window) : null;
  return own || displayShot(job.window);
}
