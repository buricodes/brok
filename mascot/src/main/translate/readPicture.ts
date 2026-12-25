import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { desktopCapturer, screen } from 'electron';
import { askMac } from '../native/index.ts';
import type { Frame, TextLine } from '../native/types.ts';

async function pictureOf(window: Frame) {
  const { id, bounds, size, scaleFactor } = screen.getDisplayMatching({
    x: Math.round(window.x),
    y: Math.round(window.y),
    width: Math.round(window.w),
    height: Math.round(window.h),
  });
  const whole = {
    width: Math.round(size.width * scaleFactor),
    height: Math.round(size.height * scaleFactor),
  };
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: whole });
  const image = (sources.find(source => source.display_id === String(id)) || sources[0])?.thumbnail;
  if (!image || image.isEmpty()) return null;
  const x = Math.max(0, Math.round((window.x - bounds.x) * scaleFactor));
  const y = Math.max(0, Math.round((window.y - bounds.y) * scaleFactor));
  return image.crop({
    x,
    y,
    width: Math.min(whole.width - x, Math.round(window.w * scaleFactor)),
    height: Math.min(whole.height - y, Math.round(window.h * scaleFactor)),
  });
}

export async function readPicture(window: Frame): Promise<TextLine[]> {
  const picture = await pictureOf(window);
  if (!picture) return [];
  const file = path.join(os.tmpdir(), 'brok-translate.png');
  fs.writeFileSync(file, picture.toPNG());
  const { lines = [] } = askMac('ocr', { path: file });
  try {
    fs.unlinkSync(file);
  } catch {}
  return lines.map(({ text, x, y, w, h }) => ({
    text,
    x: window.x + x * window.w,
    y: window.y + y * window.h,
    w: w * window.w,
    h: h * window.h,
  }));
}
