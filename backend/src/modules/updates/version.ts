import fs from 'node:fs';
import { inBackend } from '../../lib/backendFolder.ts';

const PARTS = 3;

function readVersion() {
  for (const file of [inBackend('version.json'), inBackend('../package.json')]) {
    try {
      const { version } = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (version) return String(version);
    } catch {}
  }
  return '0.0.0';
}
export const VERSION = readVersion();

const partsOf = (version: unknown) =>
  String(version)
    .replace(/^v/, '')
    .split(/[.-]/)
    .slice(0, PARTS)
    .map(part => parseInt(part, 10) || 0);

export function newer(version: string, than: string) {
  const parts = partsOf(version);
  const others = partsOf(than);
  for (let i = 0; i < PARTS; i++) if (parts[i] !== others[i]) return parts[i]! > others[i]!;
  return false;
}
