import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../../lib/platform.ts';
import { isFolder, shortPath } from './folders.ts';

interface Vault {
  path: string;
  ts?: number;
}

const SETTINGS_FOLDER = Platform.MAC
  ? path.join(Platform.HOME, 'Library/Application Support')
  : process.env.XDG_CONFIG_HOME || path.join(Platform.HOME, '.config');
const REGISTRY = path.join(SETTINGS_FOLDER, 'obsidian/obsidian.json');

function registeredVaults(): (Partial<Vault> | null)[] {
  try {
    return Object.values(JSON.parse(fs.readFileSync(REGISTRY, 'utf8')).vaults ?? {});
  } catch {
    return [];
  }
}

export const vaults = () =>
  registeredVaults()
    .filter((vault): vault is Vault => !!vault?.path && isFolder(vault.path))
    .sort((one, other) => (other.ts || 0) - (one.ts || 0))
    .map(vault => ({ path: vault.path, name: path.basename(vault.path), where: shortPath(vault.path) }));
