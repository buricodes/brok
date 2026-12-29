import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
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

export function publicKey() {
  const key = /-----BEGIN PUBLIC KEY-----[^']+-----END PUBLIC KEY-----/.exec(installerScript());
  if (!key) throw new Error('The installer has no key to check downloads with.');
  return key[0];
}

export function packageName() {
  if (Platform.MAC) return 'Brok-mac.zip';
  return `Brok-linux-${process.arch === 'arm64' ? 'arm64' : 'x64'}.tar.gz`;
}

export const packageAddress = (version: string) =>
  `https://github.com/${REPO}/releases/download/v${version}/${packageName()}`;

function installerSettings(app: string, file: string, version: string) {
  const settings: NodeJS.ProcessEnv = {
    ...process.env,
    BROK_REPO: REPO,
    BROK_UPDATE: '1',
    BROK_VERSION: version,
    BROK_ZIP_URL: pathToFileURL(file).href,
    BROK_DEST: Platform.MAC ? path.dirname(app) : app,
  };
  delete settings.ELECTRON_RUN_AS_NODE;
  return settings;
}

export function runInstaller(file: string, version: string, onFailed: () => void) {
  const env = installerSettings(installedApp()!, file, version);
  fs.mkdirSync(Platform.LOGS, { recursive: true });
  const log = fs.openSync(path.join(Platform.LOGS, 'update.log'), 'a');
  const installer = spawn('/bin/bash', ['-c', installerScript()], {
    env,
    detached: true,
    stdio: ['ignore', log, log],
  });
  installer.on('error', onFailed);
  installer.on('exit', code => {
    if (code !== 0) onFailed();
  });
  installer.unref();
  fs.closeSync(log);
}
