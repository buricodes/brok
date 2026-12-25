import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Platform from '../../../lib/platform.ts';
import type { Snapshot } from '../types.ts';
import { run } from './run.ts';

interface ClaudeProcess {
  pid: number;
  tty: string;
  resume: string;
  folder: string;
}
interface SessionFile {
  file: string;
  id: string;
  changedAt: number;
}
export interface Session {
  process: ClaudeProcess;
  file: SessionFile;
}

const HOME = os.homedir();
const TMUX_MS = 3000;
const IS_CLAUDE = /(^|\/)claude(\s|$)/;
const WITHOUT_A_WINDOW = /\s(-p|--print|--chrome-native-host)(\s|$)/;
const RESUMED = /--resume\s+([0-9a-f-]{36})/;

function namesIn(folder: string) {
  try {
    return fs.readdirSync(folder);
  } catch {
    return [];
  }
}

function claudeProjectFolders() {
  const own = fs
    .readdirSync(HOME)
    .filter(name => /^\.claude(-[\w.-]+)?$/.test(name))
    .map(name => path.join(HOME, name, 'projects'));
  const accounts = path.join(Platform.DATA, 'claude-accounts');
  const ofBrok = namesIn(accounts).map(name => path.join(accounts, name, 'projects'));
  return [...own, ...ofBrok].filter(folder => fs.existsSync(folder));
}

function readProcess(line: string) {
  const match = line.trim().match(/^(\d+)\s+(\S+)\s+(.*)$/);
  if (!match) return null;
  const [, pid, tty, command] = match as unknown as [string, string, string, string];
  if (!IS_CLAUDE.test(command.split(' ')[0]!) || WITHOUT_A_WINDOW.test(command) || tty === '??') return null;
  return { pid: Number(pid), tty, resume: command.match(RESUMED)?.[1] || '' };
}

async function folderOf(pid: number) {
  const { out } = await run('/usr/sbin/lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn']);
  return out.match(/^n(.+)$/m)?.[1] || '';
}

async function claudeProcesses(): Promise<ClaudeProcess[]> {
  const { out } = await run('/bin/ps', ['-axo', 'pid=,tty=,command=']);
  const found = out
    .split('\n')
    .map(readProcess)
    .filter(each => each !== null);
  const withFolders = await Promise.all(
    found.map(async each => ({ ...each, folder: await folderOf(each.pid) })),
  );
  return withFolders.filter(({ folder }) => folder && !folder.includes('/Brok/bots/'));
}

function sessionFilesIn(folder: string): SessionFile[] {
  if (!fs.existsSync(folder)) return [];
  return fs
    .readdirSync(folder)
    .filter(name => name.endsWith('.jsonl'))
    .map(name => {
      const file = path.join(folder, name);
      return { file, id: name.slice(0, -'.jsonl'.length), changedAt: fs.statSync(file).mtimeMs };
    });
}

function sessionFileOf({ folder, resume }: ClaudeProcess) {
  const project = folder.replace(/[^A-Za-z0-9]/g, '-');
  const files = claudeProjectFolders()
    .flatMap(root => sessionFilesIn(path.join(root, project)))
    .sort((one, other) => other.changedAt - one.changedAt);
  const resumed = resume && files.find(({ id }) => id === resume);
  return resumed || files[0] || null;
}

async function terminalBehindTmux(tty: string) {
  if (!tty) return tty;
  const folder = `/private/tmp/tmux-${process.getuid!()}`;
  const panes = await Promise.all(
    namesIn(folder).map(async name => {
      const list = ['-S', path.join(folder, name), 'list-clients', '-F', '#{client_tty} #{pane_tty}'];
      const { ok, out } = await run('tmux', list, { timeout: TMUX_MS });
      const client = ok && out.split('\n').find(line => line.startsWith(tty + ' '));
      return client ? client.split(' ')[1] : '';
    }),
  );
  return panes.find(Boolean) || tty;
}

function withFile(process: ClaudeProcess): Session[] {
  const file = sessionFileOf(process);
  return file ? [{ process, file }] : [];
}

export async function findSession(seen: Snapshot): Promise<Session | null> {
  const processes = await claudeProcesses();
  if (!processes.length) return null;
  const tty = (await terminalBehindTmux(seen.tty || '')).replace('/dev/', '');
  const sessions = processes.flatMap(withFile);
  if (tty) {
    const inTerminal = processes.find(each => each.tty === tty);
    return sessions.find(each => each.process === inTerminal) || null;
  }
  const title = (seen.title || '').toLowerCase();
  const named = sessions.filter(
    each => title && title.includes(path.basename(each.process.folder).toLowerCase()),
  );
  const candidates = named.length ? named : sessions;
  return candidates.sort((one, other) => other.file.changedAt - one.file.changedAt)[0] || null;
}
