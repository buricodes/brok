import { execFile } from 'node:child_process';
import { inBackend } from '../../lib/backendFolder.ts';
import { forgetAvailable, isSwitchedOff } from './available.ts';
import { budget } from './budget.ts';
import { IMAGE, askVersion, dockerEnv, dockerPath, hasImage, installed, isDockerUp } from './docker.ts';

const ANSWER_MS = 8000;
const BUILD_MS = 30 * 60_000;
const MOST_BYTES = 1 << 26;
const LONGEST_LOG = 4000;

let build = { state: 'idle', log: '' };

export const up = () => isDockerUp(4000);
export const building = () => build.state === 'building';

export async function info() {
  const { ok: isUp } = await askVersion(ANSWER_MS);
  return {
    dockerInstalled: installed(),
    dockerRunning: isUp,
    imageReady: isUp && (await hasImage(ANSWER_MS)),
    enabled: !isSwitchedOff(),
    build: build.state,
    budget: budget(),
  };
}

const addToLog = (words: unknown) => {
  build.log = (build.log + words).slice(-LONGEST_LOG);
};

export function buildImage() {
  if (building()) return build;
  build = { state: 'building', log: '' };
  const child = execFile(
    dockerPath(),
    ['build', '-t', IMAGE, inBackend('box')],
    { timeout: BUILD_MS, env: dockerEnv(), maxBuffer: MOST_BYTES },
    error => {
      build.state = error ? 'failed' : 'done';
      forgetAvailable();
    },
  );
  child.stdout?.on('data', addToLog);
  child.stderr?.on('data', addToLog);
  return build;
}
