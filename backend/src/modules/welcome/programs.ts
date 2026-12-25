import { execFile } from 'node:child_process';

const PROBLEM_MAX = 200;
const MOST_OUTPUT = 1 << 22;
const USUAL_TIME = 60_000;

export const runProgram = (program: string, given: string[], timeout = USUAL_TIME) =>
  new Promise<string>((resolve, reject) =>
    execFile(program, given, { timeout, maxBuffer: MOST_OUTPUT }, (error, out, problems) => {
      if (!error) return resolve(String(out) + String(problems));
      const problem = String(problems || error.message).trim();
      return reject(new Error(problem.slice(-PROBLEM_MAX)));
    }),
  );

export const openInBackground = (app: string) => runProgram('/usr/bin/open', ['-g', app]).catch(() => {});
