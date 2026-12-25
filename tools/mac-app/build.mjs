import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { bundle, ROOT } from './bundle.mjs';
import { buildWindows } from './windows.mjs';

const MAC_PRELOADS = ['notch', 'stage', 'bar', 'anywhere', 'window'];

const preload = name => [`mascot/src/preload/${name}.ts`, `preload/${name}.cjs`];

const APPS = {
  mascot: [['mascot/src/main/index.ts', 'main.cjs'], ...MAC_PRELOADS.map(preload)],
  desktop: [['desktop/src/main.ts', 'main.cjs'], preload('window')],
};

function checkTypes() {
  const command = ['node_modules/typescript/bin/tsc', '-p', 'mascot'];
  execFileSync(process.execPath, command, { cwd: ROOT, stdio: 'inherit' });
}

async function buildApp(name) {
  const folder = path.join(ROOT, name, 'dist');
  fs.rmSync(folder, { recursive: true, force: true });
  for (const [entry, file] of APPS[name]) {
    const made = path.join(folder, file);
    await bundle(entry, made);
    execFileSync(process.execPath, ['--check', made], { stdio: 'inherit' });
  }
  return folder;
}

export async function buildMacApp() {
  checkTypes();
  const folder = await buildApp('mascot');
  await buildWindows(path.join(folder, 'windows'));
  return folder;
}

export async function buildLinuxApp() {
  checkTypes();
  return buildApp('desktop');
}

if (process.argv[1] === import.meta.filename) {
  await buildMacApp();
  await buildApp('desktop');
}
