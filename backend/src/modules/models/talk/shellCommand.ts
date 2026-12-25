import { spawn } from 'node:child_process';
import fs from 'node:fs';

const MINUTE = 60_000;
const LONGEST_RUN = Number(process.env.BROK_RUN_MS) || 10 * MINUTE;
const KILL_AFTER = 3000;
const OUTPUT_MAX = 20_000;
const TOO_LONG = `stopped after ${Math.round(LONGEST_RUN / MINUTE)} minutes because it was still running. Try a narrower command, for example leave out .git and build folders.`;

export function runCommand(command: string, cwd: string, env: Record<string, string> | undefined) {
  return new Promise<string>(resolve => {
    const shell = fs.existsSync('/bin/zsh') ? '/bin/zsh' : '/bin/bash';
    const child = spawn(shell, ['-lc', command], { cwd, env: { ...process.env, ...env }, detached: true });
    let output = '';
    const stopAll = (signal: NodeJS.Signals) => {
      try {
        process.kill(-child.pid!, signal);
      } catch {}
    };
    const onExit = () => stopAll('SIGTERM');
    const finish = (note: string) => {
      clearTimeout(timer);
      process.off('exit', onExit);
      resolve(`${output.slice(-OUTPUT_MAX)}\n[${note}]`);
    };
    process.once('exit', onExit);
    child.stdout.on('data', data => (output += data));
    child.stderr.on('data', data => (output += data));
    const timer = setTimeout(() => {
      stopAll('SIGTERM');
      setTimeout(() => stopAll('SIGKILL'), KILL_AFTER);
      finish(TOO_LONG);
    }, LONGEST_RUN);
    child.on('error', error => finish(`could not start: ${error.message}`));
    child.on('close', code => finish(`exit ${code}`));
  });
}
