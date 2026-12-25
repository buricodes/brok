import { spawn } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const RESTART_MS = 3000;
const PROGRAM_FOLDERS = [
  `${os.homedir()}/.local/bin`,
  `${os.homedir()}/.npm-global/bin`,
  `${os.homedir()}/.claude/local`,
  '/usr/local/bin',
  '/usr/bin',
  '/bin',
];

let child: ChildProcess | null = null;
let isQuitting = false;

const dataHome = () => process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local/share');

function run(folder: string, logs: string) {
  const output = fs.openSync(path.join(logs, 'brok-backend.log'), 'a');
  child = spawn(process.execPath, [path.join(folder, 'server.mjs')], {
    cwd: folder,
    stdio: ['ignore', output, output],
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      BROK_LOG: path.join(logs, 'brok-calls.log'),
      PATH: [...PROGRAM_FOLDERS, process.env.PATH || ''].join(':'),
    },
  });
  child.on('exit', code => {
    child = null;
    if (!isQuitting && code !== 0) setTimeout(() => run(folder, logs), RESTART_MS);
  });
}

export function runAsChild(folder: string) {
  const logs = path.join(dataHome(), 'brok', 'logs');
  fs.mkdirSync(logs, { recursive: true });
  if (!child) run(folder, logs);
}

export function stopBackend() {
  isQuitting = true;
  child?.kill('SIGTERM');
  child = null;
}
