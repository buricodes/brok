import { execFile } from 'node:child_process';

const MOST_OUTPUT = 8 * 1024 * 1024;

export const outputOf = (program: string, words: string[], timeout: number) =>
  new Promise<Buffer | null>(resolve =>
    execFile(program, words, { timeout, maxBuffer: MOST_OUTPUT, encoding: 'buffer' }, (error, output) =>
      resolve(error ? null : output),
    ),
  );
