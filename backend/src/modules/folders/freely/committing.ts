import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ActionFacts } from '../../approvals/index.ts';
import type { KeptFolder } from '../types.ts';

const ADD_FLAGS = /^(-A|--all|-u|-v)$/;
const COMMIT_FLAGS = /^(-m|-a|-am|-q|--quiet|--message)$/;

function isPlainCommit([program = '', action = '', ...given]: string[]) {
  if (program !== 'git' || !['add', 'commit'].includes(action)) return false;
  const allowed = action === 'add' ? ADD_FLAGS : COMMIT_FLAGS;
  return given.every(word => !word.startsWith('-') || allowed.test(word));
}

function hasHooks({ path: place }: KeptFolder) {
  try {
    const given = execFileSync('git', ['-C', place, 'config', '--default', '', '--get', 'core.hooksPath']);
    if (String(given).trim()) return true;
    const hooks = path.join(place, '.git/hooks');
    return fs.existsSync(hooks) && fs.readdirSync(hooks).some(name => !name.endsWith('.sample'));
  } catch {
    return true;
  }
}

export const commitsOnly = (folder: KeptFolder, steps: string[][]) =>
  steps.some(isPlainCommit) &&
  steps.every(step => isPlainCommit(step) || ActionFacts.isHarmless(step)) &&
  !hasHooks(folder);
