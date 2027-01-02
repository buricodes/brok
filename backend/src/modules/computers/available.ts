import { execFile } from 'node:child_process';
import * as Config from '../../config/config.ts';
import * as Platform from '../../lib/platform.ts';
import { hasImage, installed, isDockerUp } from './docker.ts';
import { wait } from '../../lib/wait.ts';

const STAYS_FRESH_MS = 30_000;
const TRY_AGAIN_MS = 10 * 60_000;
const START_CHECKS = 45;
const CHECK_EVERY_MS = 2000;

let known = { at: 0, ok: false };
let starting: Promise<boolean> | null = null;
let gaveUpAt = 0;

export const isSwitchedOff = () => Config.get().boxes === false;
export const forgetAvailable = () => {
  known.at = 0;
};

async function openDocker() {
  let isMissing = false;
  execFile('/usr/bin/open', ['-ga', 'Docker'], error => {
    isMissing = !!error;
  });
  for (let check = 0; check < START_CHECKS && !isMissing; check++) {
    await wait(CHECK_EVERY_MS);
    if (await isDockerUp(4000)) {
      known = { at: 0, ok: false };
      gaveUpAt = 0;
      return true;
    }
  }
  gaveUpAt = Date.now();
  return false;
}

export async function ensureDocker() {
  if (isSwitchedOff() || !installed()) return false;
  if (await isDockerUp(5000)) {
    gaveUpAt = 0;
    return true;
  }
  if (!Platform.MAC || Date.now() - gaveUpAt < TRY_AGAIN_MS) return false;
  starting ??= openDocker().finally(() => {
    starting = null;
  });
  return starting;
}

export async function available() {
  if (isSwitchedOff()) return false;
  if (Date.now() - known.at < STAYS_FRESH_MS) return known.ok;
  const ok = await hasImage(10_000);
  known = { at: Date.now(), ok };
  return ok;
}

export async function couldStart() {
  if (isSwitchedOff() || !installed()) return false;
  if (await isDockerUp(3000)) return available();
  return Platform.MAC && Date.now() - gaveUpAt >= TRY_AGAIN_MS;
}

available.reset = () => {
  forgetAvailable();
  gaveUpAt = 0;
};
