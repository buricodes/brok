import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import { isMac } from '../lib/platform.ts';
import { runAsChild } from './childProcess.ts';
import { isHostedElsewhere, runAsAgent } from './launchAgent.ts';
import { isPortOpen, waitForPort } from './port.ts';

const TRIES_WHEN_NOT_OURS = 50;
const TRIES_WHEN_STARTED = 150;

export async function ensureBackend() {
  if (await isPortOpen()) return true;
  const folder = path.join(process.resourcesPath || '', 'backend');
  const isOurs = app.isPackaged && fs.existsSync(path.join(folder, 'server.mjs'));
  if (!isOurs || (isMac && isHostedElsewhere())) return waitForPort(TRIES_WHEN_NOT_OURS);
  if (isMac) runAsAgent(folder);
  else runAsChild(folder);
  return waitForPort(TRIES_WHEN_STARTED);
}

export { stopBackend } from './childProcess.ts';
