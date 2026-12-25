import { bytesPerSecond, bytesSoFar } from './network.ts';
import { isWrapper, tree } from './programs.ts';

const MOST_SHOWN = 4;

export async function reading(pid?: number) {
  const [programs, bytes] = await Promise.all([tree(pid), bytesSoFar()]);
  return {
    cpu: Math.round(programs.reduce((sum, { cpu }) => sum + cpu, 0)),
    netBps: bytesPerSecond(bytes),
    commands: programs
      .filter(({ cmd }) => !isWrapper(cmd))
      .map(({ cmd, secs }) => ({ cmd: cmd.slice(0, 160), secs }))
      .slice(0, MOST_SHOWN),
  };
}
