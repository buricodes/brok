import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isWaitingForUser, withoutOurWindow } from './ourWindow.ts';

const takePicture = (file: string) =>
  new Promise<void>(resolve =>
    execFile('/usr/sbin/screencapture', ['-i', '-s', '-x', '-o', file], () => resolve()),
  );

export async function grabArea() {
  if (isWaitingForUser()) return { error: 'Already waiting for you.' };
  const folder = path.join(os.homedir(), 'Brok', 'screens');
  fs.mkdirSync(folder, { recursive: true });
  const time = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const file = path.join(folder, `area-${time}.png`);
  await withoutOurWindow(() => takePicture(file));
  const isTaken = fs.existsSync(file) && fs.statSync(file).size > 0;
  return isTaken ? { path: file, name: path.basename(file) } : { cancelled: true };
}
