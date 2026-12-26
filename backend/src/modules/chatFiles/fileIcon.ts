import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import * as Platform from '../../lib/platform.ts';

const run = promisify(execFile);
const TIMEOUT_MS = 10_000;
const SIZE = '96';
const FOLDER = path.join(Platform.DATA, 'icons');
const PLAIN_ENDING = /^\.[a-z0-9]{1,12}$/;
const DRAW = `ObjC.import('AppKit');
function run([file, target]) {
  $.NSWorkspace.sharedWorkspace.iconForFile(file).TIFFRepresentation.writeToFileAtomically(target, true);
}`;
const drawing = new Map<string, Promise<string | null>>();

async function draw(file: string, icon: string) {
  const large = `${icon}.tiff`;
  try {
    fs.mkdirSync(FOLDER, { recursive: true, mode: 0o700 });
    await run('/usr/bin/osascript', ['-l', 'JavaScript', '-e', DRAW, file, large], { timeout: TIMEOUT_MS });
    await run('/usr/bin/sips', ['-s', 'format', 'png', '-Z', SIZE, large, '--out', icon], {
      timeout: TIMEOUT_MS,
    });
    return fs.existsSync(icon) ? icon : null;
  } catch {
    return null;
  } finally {
    fs.rmSync(large, { force: true });
  }
}

export async function iconOf(file: string) {
  if (!Platform.MAC) return null;
  const ending = path.extname(file).toLowerCase();
  const icon = path.join(FOLDER, `file-${PLAIN_ENDING.test(ending) ? ending.slice(1) : 'plain'}.png`);
  if (fs.existsSync(icon)) return icon;
  const started = drawing.get(icon) ?? draw(file, icon).finally(() => drawing.delete(icon));
  drawing.set(icon, started);
  return started;
}
