import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import { drawPreview } from './previewPicture.ts';

const FOLDER = path.join(Platform.DATA, 'looks');
const USUAL_WIDTH = 640;
const LARGE_WIDTH = 1400;
const MOST_KEPT = 3000;
const MOST_AT_ONCE = 3;
const TRIM_AFTER_MS = 90_000;
const RETRY_AFTER_MS = 3600_000;

const drawing = new Map<string, Promise<string | null>>();
const failedAt = new Map<string, number>();
const queue: (() => Promise<void>)[] = [];
let running = 0;

function startNext() {
  while (running < MOST_AT_ONCE && queue.length) {
    running++;
    const job = queue.pop()!;
    job().finally(() => {
      running--;
      startNext();
    });
  }
}

const drawInTurn = (file: string, preview: string, width: number) =>
  new Promise<string | null>(resolve => {
    queue.push(async () => {
      const drawn = await drawPreview(file, preview, width).catch(() => false);
      if (!drawn) failedAt.set(preview, Date.now());
      drawing.delete(preview);
      resolve(drawn ? preview : null);
    });
    startNext();
  });

function removeOldest() {
  let names: string[];
  try {
    names = fs.readdirSync(FOLDER);
  } catch {
    return;
  }
  if (names.length <= MOST_KEPT) return;
  names
    .map(name => path.join(FOLDER, name))
    .map(file => ({ file, usedAt: fs.statSync(file).atimeMs }))
    .sort((a, b) => a.usedAt - b.usedAt)
    .slice(0, names.length - MOST_KEPT)
    .forEach(({ file }) => fs.rmSync(file, { force: true }));
}
setTimeout(removeOldest, TRIM_AFTER_MS).unref();

function previewFile(file: string, isLarge: boolean) {
  const { mtimeMs, size } = fs.statSync(file);
  const name = crypto
    .createHash('sha1')
    .update(`${file}|${mtimeMs}|${size}${isLarge ? '|large' : ''}`)
    .digest('hex');
  return path.join(FOLDER, name + '.jpg');
}

export function previewOf(file: string, isLarge = false): Promise<string | null> {
  const preview = previewFile(file, isLarge);
  if (fs.existsSync(preview)) return Promise.resolve(preview);
  if (Date.now() - (failedAt.get(preview) || 0) < RETRY_AFTER_MS) return Promise.resolve(null);
  if (!drawing.has(preview))
    drawing.set(preview, drawInTurn(file, preview, isLarge ? LARGE_WIDTH : USUAL_WIDTH));
  return drawing.get(preview)!;
}
