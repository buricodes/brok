import os from 'node:os';
import { execFile, spawn } from 'node:child_process';
import * as Config from '../../config/config.ts';
import { folderOf } from './folders.ts';
import type { AuthStatus, PlanLimit } from './types.ts';

interface SignInReport {
  loggedIn?: boolean;
  email?: string;
  orgName?: string;
  subscriptionType?: string;
  authMethod?: string;
}

const STATUS_WAIT_MS = 15_000;
const USAGE_WAIT_MS = 30_000;
const USAGE_QUESTION = ['-p', '/usage', '--output-format', 'json', '--no-session-persistence'];

function environmentFor(folder: string | null) {
  const environment: NodeJS.ProcessEnv = { ...process.env, CLAUDECODE: '' };
  if (folder) environment.CLAUDE_CONFIG_DIR = folder;
  else delete environment.CLAUDE_CONFIG_DIR;
  return environment;
}

function readReport(text: string): SignInReport {
  try {
    return JSON.parse(text);
  } catch {
    return { loggedIn: false };
  }
}
const statusFrom = (report: SignInReport): AuthStatus => ({
  loggedIn: !!report.loggedIn,
  email: report.email || null,
  org: report.orgName || null,
  plan: report.subscriptionType || null,
  method: report.authMethod || null,
});

export const askStatus = (program: string, id: string): Promise<AuthStatus> =>
  new Promise(resolve =>
    execFile(
      program,
      ['auth', 'status', '--json'],
      { env: environmentFor(folderOf(id)), timeout: STATUS_WAIT_MS },
      (_, out) => resolve(statusFrom(readReport(out))),
    ),
  );

function readUsage(answer: string): string {
  try {
    return JSON.parse(answer).result || '';
  } catch {
    return '';
  }
}
function limitIn(line: string): PlanLimit[] {
  const found = line.match(/^(.+?):\s*(\d+)% used(.*)$/);
  if (!found) return [];
  const [, name = '', percent, rest = ''] = found;
  const resets = (rest.match(/resets\s+(.+)$/) || [])[1] || '';
  return [
    {
      label: name.replace(/^Current /, '').replace(/^\w/, letter => letter.toUpperCase()),
      percent: Number(percent),
      resets: resets.replace(/\s*\([^)]*\)\s*$/, ''),
    },
  ];
}

export const askUsage = (program: string, id: string): Promise<PlanLimit[]> =>
  new Promise(resolve =>
    execFile(
      program,
      USAGE_QUESTION,
      { env: environmentFor(folderOf(id)), cwd: os.tmpdir(), timeout: USAGE_WAIT_MS },
      (_, out) => resolve(readUsage(out).split('\n').flatMap(limitIn)),
    ),
  );

export const startSignIn = (program: string, id: string) =>
  spawn(program, ['auth', 'login', '--claudeai'], {
    env: environmentFor(folderOf(id)),
    stdio: ['ignore', 'ignore', 'ignore'],
  });

export async function signOut(id: string) {
  const program = Config.claudeBin();
  if (!program) return;
  await new Promise<void>(resolve =>
    execFile(
      program,
      ['auth', 'logout'],
      { env: environmentFor(folderOf(id)), timeout: STATUS_WAIT_MS },
      () => resolve(),
    ),
  );
}
