import fs from 'node:fs';
import Module, { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { bundle } from '../../tools/mac-app/bundle.mjs';

const require = createRequire(import.meta.url);
const folder = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'brok-mac-app-')));
process.on('exit', () => fs.rmSync(folder, { recursive: true, force: true }));

export async function buildPart(entry) {
  const file = path.join(folder, `${entry.replace(/\W+/g, '-')}.cjs`);
  await bundle(`mascot/src/${entry}`, file);
  return file;
}

export function loadFresh(file, electron = {}) {
  const load = Module._load;
  Module._load = (name, ...rest) => (name === 'electron' ? electron : load(name, ...rest));
  delete require.cache[file];
  try {
    return require(file);
  } finally {
    Module._load = load;
  }
}

export const loadPart = async (entry, electron) => loadFresh(await buildPart(entry), electron);
