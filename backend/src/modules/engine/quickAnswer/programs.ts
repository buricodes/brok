import { execFile } from 'node:child_process';

export interface Program {
  pid: number;
  ppid: number;
  secs: number;
  cpu: number;
  cmd: string;
}

const PS = ['-axo', 'pid=,ppid=,etime=,pcpu=,command='];
const PS_LIMITS = { maxBuffer: 8 << 20, timeout: 4000 };
const PS_LINE = /^(\d+)\s+(\d+)\s+(\S+)\s+([\d.]+)\s+(.*)$/;
const HELPERS =
  /@playwright\/mcp|mcp-server|\bmcp\b|chrome-native-host|caffeinate|privacy\/shell\/hideOutput/;
const WRAPPER = /shell-snapshots|^\/bin\/(zsh|bash|sh) -c/;
const MOST_SHOWN = 6;
const MINUTE_MS = 60_000;
const LONGEST_IN_MINUTES = 90;

export function inWords(ms: number) {
  const minutes = Math.round(ms / MINUTE_MS);
  if (minutes < 1) return `${Math.max(1, Math.round(ms / 1000))} seconds`;
  if (minutes === 1) return '1 minute';
  return minutes < LONGEST_IN_MINUTES ? `${minutes} minutes` : `${(minutes / 60).toFixed(1)} hours`;
}

function secondsOf(elapsed: string) {
  const [days, rest] = elapsed.includes('-') ? elapsed.split('-') : [0, elapsed];
  const parts = rest!.split(':').map(Number);
  while (parts.length < 3) parts.unshift(0);
  const [hours, minutes, seconds] = parts as [number, number, number];
  return Number(days) * 86_400 + hours * 3600 + minutes * 60 + seconds;
}
function programIn(line: string): Program[] {
  const found = line.trim().match(PS_LINE);
  if (!found) return [];
  const [, pid, ppid, elapsed, cpu, cmd] = found as string[] & { length: 6 };
  return [{ pid: Number(pid), ppid: Number(ppid), secs: secondsOf(elapsed!), cpu: Number(cpu), cmd: cmd! }];
}

function childrenOf(pid: number, all: Program[]) {
  const family = new Set([pid]);
  let before = 0;
  while (family.size > before) {
    before = family.size;
    for (const program of all)
      if (family.has(program.ppid) && !HELPERS.test(program.cmd)) family.add(program.pid);
  }
  return all.filter(program => program.pid !== pid && family.has(program.pid));
}

export function tree(pid?: number): Promise<Program[]> {
  if (!pid) return Promise.resolve([]);
  return new Promise(resolve =>
    execFile('/bin/ps', PS, PS_LIMITS, (error, list) =>
      resolve(error ? [] : childrenOf(pid, String(list).split('\n').flatMap(programIn))),
    ),
  );
}

export function endPrograms(programs: Pick<Program, 'pid'>[], signal: NodeJS.Signals) {
  for (const { pid } of programs)
    try {
      process.kill(pid, signal);
    } catch {}
}

export const isWrapper = (command: string) => WRAPPER.test(command);

export const commands = async (pid?: number) =>
  (await tree(pid))
    .filter(({ cmd }) => !isWrapper(cmd))
    .map(({ cmd, secs, cpu }) => ({ cmd: cmd.slice(0, 200), secs, cpu }))
    .slice(0, MOST_SHOWN);

export const describe = (programs: Omit<Program, 'pid' | 'ppid'>[]) =>
  programs
    .map(
      ({ cmd, secs, cpu }) =>
        `\`${cmd.slice(0, 90)}\` (running ${inWords(secs * 1000)}${cpu >= 1 ? ', busy' : ''})`,
    )
    .join(', ');
