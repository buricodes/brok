import { desktopCapturer, screen, systemPreferences } from 'electron';
import type { NativeImage } from 'electron';
import type { Frame } from '../native/types.ts';
import { cutOut } from './closeUp.ts';
import { looksDifferent, takeGlimpse } from './glimpse.ts';
import { OFF_LIMITS } from './limits.ts';
import type { Tools } from './types.ts';

const LONGEST_EDGE = 1960;
const SHARPEST_EDGE = 5120;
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

function framed(image: NativeImage, shown: Frame, region?: Frame) {
  if (!region) return asShot(image, shown, shown.w);
  const found = cutOut(image, shown, region);
  return found
    ? asShot(found.picture, found.area, found.area.w)
    : { error: 'That spot is outside the window. Look at the whole window again.' };
}

const sharpnessFor = (region?: Frame) => (region ? SHARPEST_EDGE : LONGEST_EDGE);

async function windowShot({ askNow, job }: Tools, { x, y, w, h }: Frame, region?: Frame) {
  const { id } = askNow('windowId', { pid: job.workingIn.pid, x, y, w, h, mine: true });
  if (!id) return null;
  const scale = Math.min(2, sharpnessFor(region) / Math.max(w, h));
  const thumbnailSize = { width: Math.round(w * scale), height: Math.round(h * scale) };
  const sources = await desktopCapturer.getSources({ types: ['window'], thumbnailSize }).catch(() => []);
  const image = sources.find(source => source.id.startsWith(`window:${id}:`))?.thumbnail;
  return image && !image.isEmpty() ? framed(image, { x, y, w, h }, region) : null;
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

async function displayShot(window: Frame | null, region?: Frame) {
  const { id, bounds, size } = displayOf(window);
  const scale = Math.min(region ? 2 : 1, sharpnessFor(region) / Math.max(size.width, size.height));
  const thumbnailSize = { width: Math.round(size.width * scale), height: Math.round(size.height * scale) };
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize });
  const image = (sources.find(source => source.display_id === String(id)) || sources[0])?.thumbnail;
  if (!image || image.isEmpty()) return { error: 'The screen could not be captured.' };
  return framed(image, { x: bounds.x, y: bounds.y, w: size.width, h: size.height }, region);
}

export async function shot(tools: Tools, region?: Frame) {
  const { askNow, job } = tools;
  if (systemPreferences.getMediaAccessStatus('screen') !== 'granted') return { error: 'screen' };
  if (askNow('onScreen').bundles.some(bundleId => OFF_LIMITS.has(bundleId))) return { error: PASSWORDS_OPEN };
  if (region && job.window)
    return (await windowShot(tools, job.window, region)) || displayShot(job.window, region);
  if (!job.window || !job.app) return displayShot(job.window, region);
  const [own, glimpse] = await Promise.all([windowShot(tools, job.window), takeGlimpse(tools)]);
  const isSame = !!glimpse && !!job.lastPictured && !looksDifferent(job.lastPictured, glimpse);
  job.lastGlimpse = glimpse;
  job.lastPictured = glimpse;
  return { ...(own || (await displayShot(job.window))), ...(isSame ? { isSame } : {}) };
}
