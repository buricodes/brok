import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import { ActionFacts } from '../approvals/index.ts';
import type { ToolInput } from '../approvals/types.ts';

const MARKERS = [
  'package.json',
  'index.html',
  'pyproject.toml',
  'requirements.txt',
  'Cargo.toml',
  'go.mod',
  'Gemfile',
  'Package.swift',
  'Makefile',
  '.gitignore',
];
const TOO_WIDE = ['Desktop', 'Documents', 'Downloads', 'Library', 'Movies', 'Music', 'Pictures', 'Public'];
const STARTS_IN =
  /^\s*cd\s+(?:"([^"$`\\]+)"|'([^']+)'|((?:\\ |[^\s;&|"'$`\\<>()])+))\s*(?:&&|;|\n)\s*([\s\S]+)$/;
const FULL_PATHS = /(?:~|\/)[^\s"'`;|&<>()]*\/[^\s"'`;|&<>()]*/g;

const real = (place: string) => {
  try {
    return fs.realpathSync(place);
  } catch {
    return '';
  }
};
const fromHome = (place: string) => place.replace(/^~(?=\/|$)/, os.homedir());
const isInside = (place: string, folder: string) => place.startsWith(folder + path.sep);

function mayBeKept(place: string) {
  const bots = real(path.join(Platform.DATA, 'bots'));
  if (bots && isInside(place, bots)) return place.slice(bots.length + 1).split(path.sep).length > 1;
  const home = real(os.homedir());
  if (!isInside(place, home) || isInside(place, real(Platform.DATA) || Platform.DATA)) return false;
  const [first = '', ...rest] = place.slice(home.length + 1).split(path.sep);
  if (first.startsWith('.') || first === 'Library') return false;
  return rest.length > 0 || !TOO_WIDE.includes(first);
}

function firstRealFolder(place: string) {
  let folder = place;
  while (folder !== path.dirname(folder)) {
    if (fs.statSync(folder, { throwIfNoEntry: false })?.isDirectory()) return real(folder);
    folder = path.dirname(folder);
  }
  return '';
}

export function projectAround(place: string) {
  let found = '';
  for (let folder = firstRealFolder(place); folder && mayBeKept(folder); folder = path.dirname(folder)) {
    if (path.relative(folder, place).split(path.sep).includes('node_modules')) found = '';
    if (fs.existsSync(path.join(folder, '.git'))) return folder;
    if (!found && MARKERS.some(name => fs.existsSync(path.join(folder, name)))) found = folder;
  }
  return found;
}

export function readCd(command: string) {
  const match = STARTS_IN.exec(command);
  if (!match) return null;
  const given = match[1] ?? match[2] ?? match[3]!.replaceAll('\\ ', ' ');
  return { place: fromHome(given), rest: match[4]! };
}

export function projectOf(agentId: string, tool: string, input: ToolInput) {
  if (ActionFacts.changesFiles(tool)) return projectAround(ActionFacts.fileOf(agentId, input));
  if (tool !== 'Bash') return '';
  const command = String(input.command || '');
  const start = readCd(command);
  if (start && path.isAbsolute(start.place)) return projectAround(start.place);
  for (const [place] of command.matchAll(FULL_PATHS)) {
    const found = projectAround(fromHome(place));
    if (found) return found;
  }
  return '';
}
