import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildLinuxApp } from './mac-app/build.mjs';
import { stageBackend } from './stage-backend.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arches = (process.argv[2] || 'x64,arm64').split(',');
const stage = path.join(root, 'build-linux');
const built = await buildLinuxApp();
fs.rmSync(stage, { recursive: true, force: true });
fs.mkdirSync(stage, { recursive: true });
fs.cpSync(built, path.join(stage, 'dist'), { recursive: true });
for (const f of ['icon.png', 'tray.png']) fs.copyFileSync(path.join(root, 'desktop', f), path.join(stage, f));
fs.writeFileSync(
  path.join(stage, 'package.json'),
  JSON.stringify(
    {
      name: 'brok',
      version: JSON.parse(fs.readFileSync(path.join(root, 'package.json'))).version,
      productName: 'Brok',
      description: 'Your team of AI Bots',
      main: 'dist/main.cjs',
    },
    null,
    2,
  ),
);

const be = stageBackend(root);
const pk = path.join(root, 'node_modules/@electron/packager/dist/index.js');
if (!fs.existsSync(pk)) throw new Error('Run npm install in the Brok folder first');
const { packager } = await import(pk);
const out = path.join(root, 'dist.noindex');

for (const arch of arches) {
  const [dir] = await packager({
    dir: stage,
    name: 'Brok',
    executableName: 'brok',
    out,
    overwrite: true,
    electronVersion: '43.8.9',
    platform: 'linux',
    arch,
    asar: false,
    prune: false,
    extraResource: [be],
    derefSymlinks: true,
  });
  fs.writeFileSync(
    path.join(dir, 'brok-app'),
    '#!/bin/sh\nHERE="$(dirname "$(readlink -f "$0")")"\nexec "$HERE/brok" --no-sandbox "$@"\n',
    { mode: 0o755 },
  );
  fs.copyFileSync(path.join(root, 'desktop/icon.png'), path.join(dir, 'brok.png'));
  const tar = path.join(out, `Brok-linux-${arch}.tar.gz`);
  fs.rmSync(tar, { force: true });
  execSync(`tar -czf "${tar}" -C "${out}" "${path.basename(dir)}"`, { stdio: 'inherit' });
  console.log(`ready: ${tar} (${(fs.statSync(tar).size / 1048576).toFixed(0)} MB)`);
}
