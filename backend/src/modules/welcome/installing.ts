import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import { runProgram } from './programs.ts';
import type { Guide } from './types.ts';

const CHECK_TIME = 180_000;
const COPY_TIME = 300_000;
const BYTES_PER_GB = 1e9;

export async function hasRoomFor(gigabytes: number) {
  const disk = await fs.promises.statfs(Platform.HOME);
  return disk.bavail * disk.bsize > gigabytes * BYTES_PER_GB;
}

const writtenOut = (file: fs.WriteStream) => new Promise<void>(resolve => file.once('drain', resolve));
const finished = (file: fs.WriteStream) =>
  new Promise<void>((resolve, reject) =>
    file.end((error?: Error | null) => (error ? reject(error) : resolve())),
  );

export async function download(address: string, target: string, guide: Guide) {
  const response = await fetch(address, { signal: guide.signal });
  if (!response.ok)
    throw new Error('The download did not start. Check your internet connection and try again.');
  const total = Number(response.headers.get('content-length')) || 0;
  let done = 0;
  const file = fs.createWriteStream(target);
  for await (const chunk of response.body!) {
    done += chunk.length;
    guide.progress(done, total);
    if (!file.write(chunk)) await writtenOut(file);
  }
  await finished(file);
  if (total && done !== total) throw new Error('The download stopped early. Try again.');
  guide.progress(0, 0);
}

async function checkMaker(app: string, team: string) {
  const signature = await runProgram('/usr/bin/codesign', ['--verify', '--strict', app], CHECK_TIME)
    .then(() => runProgram('/usr/bin/codesign', ['-dv', app]))
    .catch(() => '');
  if (!signature.includes(`TeamIdentifier=${team}`))
    throw new Error('The download was not signed by its maker, so Brok did not install it.');
}

export async function installApp(app: string, team: string) {
  await checkMaker(app, team);
  const target = path.join('/Applications', path.basename(app));
  if (fs.existsSync(target)) return;
  try {
    await runProgram('/usr/bin/ditto', [app, target], COPY_TIME);
  } catch {
    fs.rmSync(target, { recursive: true, force: true });
    throw new Error('Brok may not add apps to your Applications folder. Choose “I will do it” instead.');
  }
}

export async function withTemporaryFolder(use: (folder: string) => Promise<void>) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-setup-'));
  try {
    await use(folder);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}
