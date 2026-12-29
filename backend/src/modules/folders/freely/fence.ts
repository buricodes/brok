import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Platform from '../../../lib/platform.ts';
import type { KeptFolder } from '../types.ts';
import { NO_SCRIPTS } from './downloading.ts';

export interface Freedom {
  mayDownload: boolean;
  mayCommit: boolean;
  keeps?: string[] | null;
}

const FENCE = '/usr/bin/sandbox-exec';
const SHELLS = /\/(bash|zsh)$/;
const BROK_PORTS = [8798, 8799, 8800];
const NOT_LET_OUT = [
  'com.apple.coreservices.launchservicesd',
  'com.apple.coreservices.quarantine-resolver',
  'com.apple.lsd.open',
  'com.apple.pasteboard.1',
  'com.apple.securityd.xpc',
  'com.apple.SecurityServer',
];
const PRIVATE_IN_HOME = [
  '.ssh',
  '.aws',
  '.gnupg',
  '.netrc',
  '.git-credentials',
  '.config/gh',
  '.docker',
  '.kube',
  '.azure',
  '.config/gcloud',
  '.claude',
  '.claude.json',
  '.codex',
  '.zsh_history',
  '.bash_history',
  'Library/Keychains',
  'Library/Cookies',
  'Library/Mail',
  'Library/Messages',
  'Library/Application Support/Google/Chrome',
  'Library/Application Support/BraveSoftware',
  'Library/Application Support/Arc',
  'Library/Application Support/Firefox',
];
const FOLDERS_IN_GIT = ['hooks', 'info', 'modules', 'worktrees'];
const FILES_IN_GIT = ['config', 'config.worktree', 'commondir', 'gitdir'];
const DOWNLOADS_USE = ['.npm/_cacache', '.npm/_logs', '.npm/_locks', '.npm/_update-notifier-last-checked'];
const RUNS_LATER = String.raw`/\.(git|ssh|husky|vscode|claude|github|config)(/|$)|/\.[^/]*rc$|/\.(bash_|z)?profile$`;

export const canFence = () => process.platform === 'darwin' && fs.existsSync(FENCE);

const quoted = (text: string) => `'${text.replaceAll("'", `'\\''`)}'`;
const written = (place: string) => JSON.stringify(place);
const real = (place: string) => {
  try {
    return fs.realpathSync(place);
  } catch {
    return place;
  }
};
const bothWays = (place: string) => [...new Set([place, real(place)])];
const under = (places: string[]) =>
  places
    .flatMap(bothWays)
    .map(place => `(subpath ${written(place)})`)
    .join(' ');
const inHome = (names: string[]) => names.map(name => path.join(os.homedir(), name));
const tempFolders = () => [real(os.tmpdir()), '/private/tmp'];

const inside = (folder: KeptFolder, pattern: string) =>
  `(require-all (subpath ${written(folder.path)}) (regex #"${pattern}"))`;

function whatStays({ path: place }: KeptFolder, keeps: string[]) {
  const kept = keeps.map(name =>
    name.endsWith('/')
      ? `(subpath ${written(path.join(place, name))})`
      : `(literal ${written(path.join(place, name))})`,
  );
  return `(deny file-write-unlink (literal ${written(place)}) ${kept.join(' ')})`;
}

function profile(folder: KeptFolder, { mayDownload, mayCommit, keeps }: Freedom) {
  const gitFolder = path.join(folder.path, '.git');
  const closed = (kind: string) => (name: string) => `(${kind} ${written(path.join(gitFolder, name))})`;
  const closedInGit = mayCommit
    ? [
        `(literal ${written(gitFolder)})`,
        ...FOLDERS_IN_GIT.map(closed('subpath')),
        ...FILES_IN_GIT.map(closed('literal')),
      ].join(' ')
    : `(subpath ${written(gitFolder)})`;
  const ports = [...BROK_PORTS, Number(process.env.BROK_PORT)].filter(Boolean);
  const network = mayDownload
    ? '(deny network-outbound (remote unix-socket)) (allow network-outbound (literal "/private/var/run/mDNSResponder"))'
    : `(deny network-outbound) (allow network-outbound (remote ip "localhost:*"))`;
  return [
    '(version 1) (allow default) (deny file-write*)',
    `(allow file-write* ${under([folder.path, ...tempFolders(), ...(mayDownload ? inHome(DOWNLOADS_USE) : [])])} (literal "/dev/null") (regex #"^/dev/(tty|fd|std|dtrace)"))`,
    `(deny file-write* ${inside(folder, RUNS_LATER)})`,
    mayCommit ? `(allow file-write* (subpath ${written(gitFolder)}))` : '',
    whatStays(folder, keeps ?? []),
    `(deny file-write* ${closedInGit} (regex #"/\\.env(\\.[^/]*)?$"))`,
    `(deny file-read* ${under([...inHome([...PRIVATE_IN_HOME, ...(mayDownload ? [] : ['.npmrc'])]), Platform.DATA])})`,
    `(allow file-read* ${under([path.join(Platform.DATA, 'bots'), path.join(Platform.DATA, 'uploads')])})`,
    `(deny file-read* (regex #"/\\.env(\\.[^/]*)?$"))`,
    `(allow file-read* ${inside(folder, String.raw`/\.env(\.[^/]*)?$`)})`,
    '(deny signal) (allow signal (target same-sandbox))',
    network,
    `(deny network-outbound ${ports.map(port => `(remote ip "localhost:${port}")`).join(' ')})`,
    `(deny appleevent-send) (deny job-creation) (deny mach-lookup ${NOT_LET_OUT.map(name => `(global-name "${name}")`).join(' ')})`,
  ].join(' ');
}

export function fenced(folder: KeptFolder, start: string, command: string, freedom: Freedom) {
  const shell = SHELLS.test(process.env.SHELL || '') ? process.env.SHELL! : '/bin/bash';
  const limits = freedom.mayDownload ? 'could only change' : 'was offline and could only change';
  const note = `(This command ${limits} ${folder.path}. If that is why it failed, run it again with " # outside" at the end and the user is asked.)`;
  return `cd ${quoted(start)} && { ${freedom.mayDownload ? `${NO_SCRIPTS} ` : ''}${FENCE} -p ${quoted(profile(folder, freedom))} ${shell} -c ${quoted(command)} || { brok_code=$?; echo ${quoted(note)} >&2; (exit $brok_code); }; }`;
}
