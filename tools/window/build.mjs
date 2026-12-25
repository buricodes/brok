import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '../..');

export function buildWindow() {
  const run = (...command) => execFileSync(process.execPath, command, { cwd: ROOT, stdio: 'inherit' });
  run('node_modules/typescript/bin/tsc', '-p', 'frontend');
  run('node_modules/vite/bin/vite.js', 'build', '--config', 'frontend/vite.config.mts', '--logLevel', 'warn');
  run('tools/window/pageframe.mjs');
  run('tools/window/styles.mjs');
}

if (process.argv[1] === import.meta.filename) buildWindow();
