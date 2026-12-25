import { execFile, type ExecFileOptions } from 'node:child_process';

export interface Ran {
  ok: boolean;
  out: string;
  err: string;
}

const LONGEST_MS = 10_000;
const MOST_BYTES = 50 * 1024 * 1024;

export const run = (program: string, given: string[], options: ExecFileOptions = {}) =>
  new Promise<Ran>(resolve =>
    execFile(program, given, { timeout: LONGEST_MS, maxBuffer: MOST_BYTES, ...options }, (error, out, err) =>
      resolve({ ok: !error, out: String(out || ''), err: String(err || error?.message || '') }),
    ),
  );
