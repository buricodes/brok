import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { COPIES } from '../repository.ts';
import type { KeptFolder } from '../types.ts';

const LARGEST_ANSWER = 64e6;
const LONGEST_MS = 120_000;
const NEVER_KEPT = [
  'node_modules/',
  '.venv/',
  'venv/',
  '__pycache__/',
  '.next/',
  '.vite/',
  '.DS_Store',
  '.env',
  '.env.*',
  '!.env.example',
  '*.pem',
  '*.key',
  '*.p12',
];
const SETTINGS = [
  ['core.bare', 'false'],
  ['core.autocrlf', 'false'],
  ['core.hooksPath', '/dev/null'],
  ['core.fsmonitor', 'false'],
  ['core.untrackedCache', 'false'],
  ['core.excludesFile', '/dev/null'],
  ['gc.auto', '0'],
  ['user.name', 'Brok'],
  ['user.email', 'brok@localhost'],
  ['commit.gpgSign', 'false'],
];

const run = (program: string, args: string[], options: object = {}) =>
  new Promise<string>((resolve, reject) =>
    execFile(program, args, { timeout: LONGEST_MS, maxBuffer: LARGEST_ANSWER, ...options }, (error, out) =>
      error ? reject(error) : resolve(String(out)),
    ),
  );

let hasGit: Promise<boolean> | null = null;
const lookForGit = () =>
  (process.platform === 'darwin' ? run('/usr/bin/xcode-select', ['-p']) : Promise.resolve(''))
    .then(() => run('git', ['--version']))
    .then(
      () => true,
      () => {
        hasGit = null;
        return false;
      },
    );
export const gitIsHere = () => (hasGit ??= lookForGit());

export const copyOf = ({ id }: Pick<KeptFolder, 'id'>) => path.join(COPIES, id);

export function git(folder: KeptFolder, args: string[], more: Record<string, string> = {}) {
  const { GIT_INDEX_FILE: _index, GIT_OBJECT_DIRECTORY: _objects, ...usual } = process.env;
  const env = {
    ...usual,
    GIT_DIR: copyOf(folder),
    GIT_WORK_TREE: folder.path,
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_TERMINAL_PROMPT: '0',
    ...more,
  };
  const cwd = fs.existsSync(folder.path) ? folder.path : copyOf(folder);
  return run('git', args, { cwd, env });
}

export async function prepareCopy(folder: KeptFolder) {
  const copy = copyOf(folder);
  fs.rmSync(path.join(copy, 'index.lock'), { force: true });
  if (fs.existsSync(path.join(copy, 'ready'))) return;
  fs.mkdirSync(copy, { recursive: true, mode: 0o700 });
  await git(folder, ['init', '--quiet']);
  for (const [name, value] of SETTINGS) await git(folder, ['config', name!, value!]);
  fs.mkdirSync(path.join(copy, 'info'), { recursive: true });
  fs.writeFileSync(path.join(copy, 'info/exclude'), NEVER_KEPT.join('\n') + '\n');
  fs.writeFileSync(path.join(copy, 'info/attributes'), '* -text -filter -ident -working-tree-encoding\n');
  fs.writeFileSync(path.join(copy, 'ready'), '');
}
