import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import { sheetOf } from './previewSheet.ts';

const QUALITY = '72';
const TIMEOUT_MS = 15_000;
const IMAGE = /\.(png|jpe?g|webp|heic|gif|tiff?|bmp|avif)$/i;
const VIDEO = /\.(mp4|mov|webm|m4v)$/i;
const TEXT = /\.(md|txt|html)$/i;
const PDF = /\.pdf$/i;

const run = (program: string, options: string[]) =>
  new Promise<void>(resolve => {
    execFile(program, options, { timeout: TIMEOUT_MS }, () => resolve());
  });

function drawableOf(file: string, workFolder: string) {
  if (!TEXT.test(file)) return file;
  const sheet = sheetOf(file);
  if (!sheet) return null;
  const page = path.join(workFolder, 'page.html');
  fs.writeFileSync(page, sheet);
  return page;
}

async function quickLook(file: string, workFolder: string, width: number) {
  const drawable = drawableOf(file, workFolder);
  if (!drawable) return null;
  await run('/usr/bin/qlmanage', ['-t', '-s', String(width), '-o', workFolder, drawable]);
  const picture = fs.readdirSync(workFolder).find(name => name.endsWith('.png'));
  return picture ? path.join(workFolder, picture) : null;
}

async function drawOnMac(file: string, picture: string, workFolder: string, width: number) {
  const source = IMAGE.test(file) ? file : await quickLook(file, workFolder, width);
  if (!source) return;
  const quality = ['-s', 'format', 'jpeg', '-s', 'formatOptions', QUALITY];
  await run('/usr/bin/sips', [...quality, '-Z', String(width), source, '--out', picture]);
}

async function drawOnLinux(file: string, picture: string, width: number) {
  if (VIDEO.test(file)) {
    const firstFrame = ['-frames:v', '1', '-vf', `scale=${width}:-2`];
    return run('ffmpeg', ['-y', '-loglevel', 'error', '-i', file, ...firstFrame, picture]);
  }
  if (PDF.test(file)) {
    const withoutEnding = picture.replace(/\.jpg$/, '');
    return run('pdftoppm', ['-jpeg', '-singlefile', '-scale-to', String(width), file, withoutEnding]);
  }
  if (!IMAGE.test(file)) return undefined;
  const size = ['-resize', `${width}x${width}>`, '-quality', QUALITY];
  const program = Platform.has('magick') ? 'magick' : 'convert';
  return run(program, [file + '[0]', '-auto-orient', ...size, picture]);
}

function keep(picture: string, target: string) {
  fs.mkdirSync(path.dirname(target), { recursive: true, mode: 0o700 });
  fs.copyFileSync(picture, target + '.tmp');
  fs.renameSync(target + '.tmp', target);
}

export async function drawPreview(file: string, target: string, width: number) {
  const workFolder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-look-'));
  const picture = path.join(workFolder, 'look.jpg');
  try {
    if (Platform.MAC) await drawOnMac(file, picture, workFolder, width);
    else await drawOnLinux(file, picture, width);
    if (!fs.existsSync(picture) || !fs.statSync(picture).size) return false;
    keep(picture, target);
    return true;
  } finally {
    fs.rmSync(workFolder, { recursive: true, force: true });
  }
}
