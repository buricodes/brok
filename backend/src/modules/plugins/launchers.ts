import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { inBackend } from '../../lib/backendFolder.ts';
import * as Platform from '../../lib/platform.ts';

const ON_PATH = path.join(os.homedir(), '.local/bin/brok');

function makeLauncher(folder: string, name: string, script: string) {
  const file = path.join(folder, name);
  const body = `#!/bin/sh\nELECTRON_RUN_AS_NODE=1 exec "${process.execPath}" "${inBackend(script)}" "$@"\n`;
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== body) {
    fs.writeFileSync(file, body);
    fs.chmodSync(file, 0o755);
  }
  return file;
}

const isFreeOrLink = (file: string) => !fs.existsSync(file) || fs.lstatSync(file).isSymbolicLink();

function linkOnPath(launcher: string) {
  try {
    if (!fs.existsSync(path.dirname(ON_PATH)) || !isFreeOrLink(ON_PATH)) return;
    fs.rmSync(ON_PATH, { force: true });
    fs.symlinkSync(launcher, ON_PATH);
  } catch {}
}

export function launchers() {
  const folder = path.join(Platform.DATA, 'bin');
  fs.mkdirSync(folder, { recursive: true });
  const cli = makeLauncher(folder, 'brok', 'cli.mjs');
  const mcp = makeLauncher(folder, 'brok-mcp', 'teammcp.mjs');
  linkOnPath(cli);
  return { cli, mcp, onPath: fs.existsSync(ON_PATH) };
}
