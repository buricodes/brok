import { execFile } from 'node:child_process';
import type { Program } from './programs.ts';
import { isWrapper } from './programs.ts';

const LIMIT_MS = 4000;

function listeners(pids: number[]) {
  const asked = ['-nP', '-a', '-p', pids.join(','), '-iTCP', '-sTCP:LISTEN', '-Fpn'];
  return new Promise<Map<number, number[]>>(resolve =>
    execFile('lsof', asked, { timeout: LIMIT_MS }, (_error, list) => {
      const found = new Map<number, number[]>();
      let pid = 0;
      for (const line of String(list || '').split('\n')) {
        if (line.startsWith('p')) pid = Number(line.slice(1));
        const port = line.startsWith('n') && Number(/:(\d+)$/.exec(line)?.[1]);
        if (port) found.set(pid, [...(found.get(pid) ?? []), port]);
      }
      resolve(found);
    }),
  );
}

function familyOf(server: number, programs: Program[]) {
  const family = new Set([server]);
  const parentOf = (pid: number) => programs.find(program => program.pid === pid)?.ppid;
  for (let parent = parentOf(server); parent; parent = parentOf(parent)) family.add(parent);
  const below = new Set([server]);
  for (let before = 0; below.size > before;) {
    before = below.size;
    for (const { pid, ppid } of programs) if (below.has(ppid)) below.add(pid);
  }
  return [...family, ...below];
}

export async function serverPorts(programs: Program[]): Promise<number[]> {
  const found = await listeners(programs.map(({ pid }) => pid));
  const serving = new Set([...found.keys()].flatMap(pid => familyOf(pid, programs)));
  const isOnlyServing = programs.every(({ pid, cmd }) => isWrapper(cmd) || serving.has(pid));
  return isOnlyServing ? [...new Set([...found.values()].flat())] : [];
}
