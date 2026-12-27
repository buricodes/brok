import fs from 'node:fs';
import path from 'node:path';
import { ActionFacts } from '../../approvals/index.ts';
import type { KeptFolder } from '../types.ts';

const ACTIONS = ['install', 'i', 'add', 'ci'];
const FLAGS = /^(-D|-E|--save-dev|--save-exact|--no-audit|--no-fund|--legacy-peer-deps)$/;
const PACKAGE = /^(@[\w.-]+\/)?[\w][\w.-]*(@[\w.^~*-]+)?$/;
const PLAIN_VERSION = /^[\w.^~*<>=| +-]*$/;
const LISTS = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies', 'overrides'];
const REGISTRY = 'https://registry.npmjs.org/';

export const NO_SCRIPTS = 'npm_config_ignore_scripts=true';

const isInstall = ([program = '', action = '', ...given]: string[]) =>
  program === 'npm' &&
  ACTIONS.includes(action) &&
  given.every(word => FLAGS.test(word) || PACKAGE.test(word));

function read(file: string): Record<string, unknown> | null {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>;
  } catch {
    return null;
  }
}
function foldersUpTo(start: string, top: string) {
  const folders = [top];
  for (let folder = start; folder !== top; folder = path.dirname(folder)) folders.push(folder);
  return folders;
}
function comesFromRegistry(folder: string) {
  const file = path.join(folder, 'package.json');
  const isThere = fs.existsSync(file);
  const lists = isThere ? read(file) : {};
  if (!lists || lists.workspaces) return false;
  const versions = LISTS.flatMap(name => Object.values((lists[name] as object | undefined) ?? {}));
  if (!versions.every(version => typeof version === 'string' && PLAIN_VERSION.test(version))) return false;
  const lock = path.join(folder, 'package-lock.json');
  const places = fs.existsSync(lock)
    ? [...fs.readFileSync(lock, 'utf8').matchAll(/"resolved"\s*:\s*"([^"]*)"/g)]
    : [];
  return places.every(([, place]) => place!.startsWith(REGISTRY));
}

export function downloadsOnly(folder: KeptFolder, start: string, steps: string[][]) {
  if (!steps.some(isInstall)) return false;
  if (!steps.every(step => isInstall(step) || ActionFacts.isHarmless(step))) return false;
  return foldersUpTo(start, folder.path).every(
    place =>
      !fs.existsSync(path.join(place, '.npmrc')) &&
      !fs.existsSync(path.join(place, 'npm-shrinkwrap.json')) &&
      comesFromRegistry(place),
  );
}
