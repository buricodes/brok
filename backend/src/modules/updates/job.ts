import fs from 'node:fs';
import path from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import * as Platform from '../../lib/platform.ts';
import { db, now, save } from '../../lib/store.ts';
import { download } from './download.ts';
import { packageAddress, packageName, publicKey, runInstaller } from './installer.ts';
import * as Progress from './progress.ts';
import { isSignedBy } from './signature.ts';
import { speedometer } from './speed.ts';
import { UpdateTrouble, type Trouble } from './types.ts';

const FOLDER = path.join(Platform.DATA, 'update');
const ROOM_NEEDED = 1e9;
const WHOLE = 100;
const LOOK_AGAIN_MS = 1000;
const QUIET_LOOKS = 2;
const LONGEST_INSTALL_MS = 5 * 60_000;

let whoIsBusy = (): string[] => [];
let isImpatient = false;

export const useBusy = (ask: () => string[]) => {
  whoIsBusy = ask;
};
export const stopWaiting = () => {
  isImpatient = true;
};
export const tidy = () => fs.rmSync(FOLDER, { recursive: true, force: true });

function noteStage(stage: 'download' | 'restart') {
  Object.assign((db.update ??= {}), { installing: now(), stage });
  save();
}

export function giveUp(trouble: Trouble) {
  delete db.update?.installing;
  delete db.update?.stage;
  save();
  Progress.fail(trouble);
}

function makeRoom(version: string) {
  const folder = path.join(FOLDER, version);
  fs.mkdirSync(folder, { recursive: true });
  for (const name of fs.readdirSync(FOLDER))
    if (name !== version) fs.rmSync(path.join(FOLDER, name), { recursive: true, force: true });
  const { bavail, bsize } = fs.statfsSync(folder);
  if (bavail * bsize < ROOM_NEEDED) throw new UpdateTrouble('space');
  return path.join(folder, packageName());
}

async function fetchPackage(address: string, file: string) {
  const speed = speedometer();
  await download(address, file, {
    onProgress: ({ done, total }) => {
      speed.note(done);
      Progress.report({
        isOffline: false,
        percent: total ? Math.floor((done / total) * WHOLE) : null,
        secondsLeft: total ? speed.secondsFor(total - done) : null,
      });
    },
    onLost: () => {
      speed.forget();
      Progress.report({ isOffline: true, secondsLeft: null });
    },
  });
}

async function fetchSignature(address: string, file: string) {
  fs.rmSync(file, { force: true });
  await download(address, file, {
    onProgress: () => Progress.report({ isOffline: false }),
    onLost: () => Progress.report({ isOffline: true }),
  }).catch(() => {
    throw new UpdateTrouble('stranger');
  });
  return fs.readFileSync(file);
}

async function checkPackage(address: string, file: string) {
  Progress.enter('check', { percent: WHOLE });
  const signature = await fetchSignature(`${address}.sig`, `${file}.sig`);
  if (await isSignedBy(publicKey(), file, signature)) return;
  tidy();
  throw new UpdateTrouble('stranger');
}

async function waitForQuiet() {
  isImpatient = false;
  let quietLooks = 0;
  while (!isImpatient && quietLooks < QUIET_LOOKS) {
    const waitingFor = whoIsBusy();
    quietLooks = waitingFor.length ? 0 : quietLooks + 1;
    if (waitingFor.length) Progress.enter('wait', { waitingFor });
    await pause(LOOK_AGAIN_MS);
  }
}

function replaceBrok(file: string, version: string) {
  noteStage('restart');
  Progress.enter('restart');
  const stuck = setTimeout(() => giveUp('stopped'), LONGEST_INSTALL_MS).unref();
  runInstaller(file, version, () => {
    clearTimeout(stuck);
    giveUp('stopped');
  });
}

export async function run(version: string) {
  try {
    noteStage('download');
    const address = packageAddress(version);
    const file = makeRoom(version);
    await fetchPackage(address, file);
    await checkPackage(address, file);
    await waitForQuiet();
    replaceBrok(file, version);
  } catch (error) {
    console.error('update', (error as Error).message);
    giveUp(error instanceof UpdateTrouble ? error.trouble : 'stopped');
  }
}
