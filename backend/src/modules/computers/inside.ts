import { execFile } from 'node:child_process';
import { boxName, docker, dockerEnv, dockerPath } from './docker.ts';
import type { DockerAnswer } from './types.ts';

interface ExecOptions {
  input?: string | Buffer;
  ms?: number;
  root?: boolean;
}

const COPY_MS = 120_000;
const MOST_BYTES = 8e6;

export function exec(
  agentId: string,
  command: string[],
  { input, ms = 60_000, root = false }: ExecOptions = {},
) {
  const options = [...(input === undefined ? [] : ['-i']), ...(root ? ['-u', '0'] : [])];
  return new Promise<DockerAnswer & { code: number | string }>(resolve => {
    const child = execFile(
      dockerPath(),
      ['exec', ...options, boxName(agentId), ...command],
      { timeout: ms, env: dockerEnv(), maxBuffer: MOST_BYTES },
      (error, out, err) =>
        resolve({
          ok: !error,
          code: error?.code ?? 0,
          out: String(out),
          err: String(err) || (error ? error.message : ''),
        }),
    );
    child.stdin!.on('error', () => {});
    if (input !== undefined) child.stdin!.end(input);
  });
}

export const copyIn = (agentId: string, from: string, to: string) =>
  docker(['cp', from, `${boxName(agentId)}:${to}`], COPY_MS);
export const copyOut = (agentId: string, from: string, to: string) =>
  docker(['cp', `${boxName(agentId)}:${from}`, to], COPY_MS);
export const shellPrefix = (agentId: string) => `${dockerPath()} exec ${boxName(agentId)} bash -lc`;
