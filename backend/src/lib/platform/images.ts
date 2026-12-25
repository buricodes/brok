import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { type ImageSize, sizeInHeader } from './imageHeader.ts';
import { has, MAC } from './system.ts';

const USUAL_QUALITY = 80;

function sizeFromMac(file: string): ImageSize {
  const said = execFileSync('/usr/bin/sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file]).toString();
  return {
    width: Number(said.match(/pixelWidth: (\d+)/)?.[1]),
    height: Number(said.match(/pixelHeight: (\d+)/)?.[1]),
  };
}

export function imageSize(file: string, { headerOnly = false } = {}): ImageSize | null {
  try {
    const size = sizeInHeader(file);
    if (size) return size;
  } catch {}
  if (!MAC || headerOnly) return null;
  try {
    return sizeFromMac(file);
  } catch {
    return null;
  }
}

function shrinker(file: string, target: string, longest: number, quality: string) {
  if (MAC) {
    const format = ['-s', 'format', 'jpeg', '-s', 'formatOptions', quality];
    return { program: '/usr/bin/sips', options: ['-Z', String(longest), ...format, file, '--out', target] };
  }
  const program = ['magick', 'convert'].find(has);
  if (!program) return null;
  const size = `${longest}x${longest}>`;
  return { program, options: [file + '[0]', '-resize', size, '-quality', quality, target] };
}

export function shrinkImage(file: string, target: string, longest: number, quality = USUAL_QUALITY) {
  const shrink = shrinker(file, target, longest, String(quality));
  if (!shrink) return false;
  try {
    execFileSync(shrink.program, shrink.options, { stdio: 'ignore' });
    return fs.existsSync(target);
  } catch {
    return false;
  }
}
