import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isPlain, namesSecret } from './shapes.ts';

const SHORTEST = 8;
const LARGEST_FILE = 200_000;
const MOST_FILES = 40;
const SETTINGS_FILE = /^\.(?:secrets\.)?env(?:\.[\w-]+)*$/;
const SETTINGS_LINE = /^\s*(?:export\s+)?([A-Za-z_][\w.]*)\s*=\s*(.*)$/;
const WORD = /(?<![-\w])[\w~$.@/][\w~$.@/+-]*/g;
const MOST_WORDS = 80;
const GOES_TO = /\bcd\s+(?:"([^"]+)"|'([^']+)'|([^\s;&|'\")]+))/g;

const isOrdinaryWord = (value: string) => /^[a-z]+$/.test(value);
export const worthHiding = (value: string) =>
  value.length >= SHORTEST && !isPlain(value) && !isOrdinaryWord(value);

const unquoted = (value: string) => {
  const quoted = /^(["'])(.*?)\1/.exec(value);
  return quoted ? quoted[2]! : value.replace(/\s+#.*$/, '').trim();
};

function secretsInFile(file: string) {
  try {
    if (fs.statSync(file).size > LARGEST_FILE) return [];
    return fs
      .readFileSync(file, 'utf8')
      .split('\n')
      .flatMap(line => {
        const [, name, value] = SETTINGS_LINE.exec(line) ?? [];
        return name && namesSecret(name) ? [unquoted(value!)] : [];
      });
  } catch {
    return [];
  }
}

function withParents(folder: string) {
  const folders: string[] = [];
  const top = path.dirname(os.homedir());
  for (let at = folder; at !== top && at !== path.dirname(at); at = path.dirname(at)) folders.push(at);
  return folders;
}
function settingsFilesIn(folder: string) {
  try {
    return fs
      .readdirSync(folder)
      .filter(name => SETTINGS_FILE.test(name))
      .map(name => path.join(folder, name));
  } catch {
    return [];
  }
}

const atHome = (given: string) => given.replace(/^(~|\$HOME)(?=\/|$)/, os.homedir());

export function foldersIn(command: string, start: string) {
  let folder = start;
  const visited = [start];
  for (const [, double, single, bare] of command.matchAll(GOES_TO)) {
    folder = path.resolve(folder, atHome((double ?? single ?? bare)!));
    visited.push(folder);
  }
  const named = (command.match(WORD) ?? []).slice(0, MOST_WORDS).map(atHome);
  return [...visited, ...new Set(visited.flatMap(from => named.map(word => path.resolve(from, word))))];
}

export function secretsNear(folders: string[]) {
  const files = new Set([...new Set(folders.flatMap(withParents))].flatMap(settingsFilesIn));
  return [...files].slice(0, MOST_FILES).flatMap(secretsInFile).filter(worthHiding);
}
export const secretsInEnvironment = (environment: NodeJS.ProcessEnv) =>
  Object.entries(environment).flatMap(([name, value]) =>
    value && namesSecret(name) && worthHiding(value) ? [value] : [],
  );
