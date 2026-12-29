import os from 'node:os';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';

const OPEN_TO_BOTS = ['bots', 'uploads'];
const IN_HOME = [
  '.ssh',
  '.aws',
  '.gnupg',
  '.azure',
  '.kube',
  '.docker',
  '.netrc',
  '.pgpass',
  '.pypirc',
  '.git-credentials',
  '.config/gh',
  '.config/gcloud',
  '.codex',
  'Library/Keychains',
  'Library/Cookies',
  'Library/Application Support/Google/Chrome',
  'Library/Application Support/BraveSoftware',
  'Library/Application Support/Arc',
  'Library/Application Support/Firefox',
];
const PERSONAL = ['Messages', 'Mail', 'Safari', 'Calendars', 'HomeKit'].map(name => `Library/${name}`);
const KEPT_IN_BOTS = ['.secrets.env', '.mcp.json'];
const WILD = /[*?[]|\{[^}]*(,|\.\.)[^}]*\}/;

const partsOf = (file: string) => file.toLowerCase().split('/').filter(Boolean);
const data = () => partsOf(Platform.DATA);
const atHome = (names: string[]) => names.map(name => partsOf(path.join(os.homedir(), name)));
const places = () => [data(), ...atHome(IN_HOME)];

export const hasWildcard = (word: string) => WILD.test(word);

function fits(pattern: string, name: string) {
  if (/^[*?]/.test(pattern) && name.startsWith('.')) return false;
  const wanted = pattern.replace(/\{[^}]*\}/g, '*').replace(/\[[^\]]*\]/g, '?');
  let at = 0;
  let place = 0;
  let star = -1;
  let retry = 0;
  while (place < name.length) {
    if (wanted[at] === '*') {
      star = at++;
      retry = place;
    } else if (wanted[at] === '?' || wanted[at] === name[place]) {
      at += 1;
      place += 1;
    } else if (star >= 0) {
      at = star + 1;
      place = ++retry;
    } else return false;
  }
  return /^\**$/.test(wanted.slice(at));
}

function rests(pattern: string[], place: string[]): string[][] {
  if (!place.length) return [pattern];
  if (!pattern.length) return [];
  const [first, ...more] = pattern as [string, ...string[]];
  if (first === '**') return [...rests(more, place), ...rests(pattern, place.slice(1))];
  return fits(first, place[0]!) ? rests(more, place.slice(1)) : [];
}

const isOpen = ([first, ...more]: string[], ownFolder: string) => {
  if (!first || !OPEN_TO_BOTS.includes(first)) return false;
  const takesKept = more.some(part => part === '**' || KEPT_IN_BOTS.some(name => fits(part, name)));
  return first !== 'bots' || more[0] === ownFolder || !takesKept;
};

export function mayMatchPrivate(agentId: string, pattern: string) {
  const parts = partsOf(pattern);
  const own = agentId.toLowerCase();
  if (rests(parts, data()).some(rest => !isOpen(rest, own))) return true;
  return places()
    .slice(1)
    .some(place => rests(parts, place).length > 0);
}

export const mayMatchPersonal = (pattern: string) =>
  atHome(PERSONAL).some(place => rests(partsOf(pattern), place).length > 0);

export function holdsPrivate(folder: string) {
  const parts = partsOf(folder);
  const isAbove = (place: string[]) => parts.every((part, at) => fits(part, place[at] ?? ''));
  return isAbove([...data(), 'bots']) || places().some(isAbove);
}
