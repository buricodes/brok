import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { inBackend } from '../../lib/backendFolder.ts';
import * as Platform from '../../lib/platform.ts';

export const REPO = process.env.BROK_REPO || 'buricodes/brok';

function installedApp() {
  if (Platform.MAC) return process.execPath.match(/^(.*?\.app)\//)?.[1] ?? null;
  if (!Platform.LINUX) return null;
  const folder = inBackend('../..');
  return fs.existsSync(path.join(folder, 'brok-app')) ? folder : null;
}

export function canInstall() {
  const app = installedApp();
  if (!app) return false;
  return Platform.MAC ? path.basename(app) === 'Brok.app' : true;
}

function installerScript() {
  const file = [inBackend('install.sh'), inBackend('../install.sh')].find(place => fs.existsSync(place));
  if (!file) throw new Error('The installer is missing. Install Brok again from its page on GitHub.');
  return fs.readFileSync(file, 'utf8');
}

function installerSettings(app: string) {
  const settings: NodeJS.ProcessEnv = {
    ...process.env,
    BROK_REPO: REPO,
    BROK_UPDATE: '1',
    BROK_DEST: Platform.MAC ? path.dirname(app) : app,
  };
  delete settings.ELECTRON_RUN_AS_NODE;
  return settings;
}

export function runInstaller() {
  const env = installerSettings(installedApp()!);
  fs.mkdirSync(Platform.LOGS, { recursive: true });
  const log = fs.openSync(path.join(Platform.LOGS, 'update.log'), 'a');
  spawn('/bin/bash', ['-c', installerScript()], { env, detached: true, stdio: ['ignore', log, log] }).unref();
}
