import os from 'node:os';
import path from 'node:path';
import * as Platform from '../lib/platform.ts';

const folders = () => [
  '/opt/homebrew/bin',
  '/usr/local/bin',
  path.join(os.homedir(), '.local/bin'),
  path.join(os.homedir(), '.claude/local'),
  path.join(os.homedir(), '.npm-global/bin'),
  '/usr/bin',
];

const findProgram = (name: string) =>
  folders()
    .map(folder => path.join(folder, name))
    .find(Platform.isFile) || null;

export const agents = () => ({
  claude: findProgram('claude'),
  codex: findProgram('codex'),
  gemini: findProgram('gemini'),
});

export const claudeBin = () => process.env.BROK_CLAUDE || agents().claude;
