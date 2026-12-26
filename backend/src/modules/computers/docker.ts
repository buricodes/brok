import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import type { DockerAnswer } from './types.ts';

const IN_THE_APP = '/Applications/Docker.app/Contents/Resources/bin';
const PLACES = [
  '/usr/local/bin/docker',
  '/opt/homebrew/bin/docker',
  '/usr/bin/docker',
  path.join(Platform.HOME, '.docker/bin/docker'),
  `${IN_THE_APP}/docker`,
];
const LONGEST_NAME = 24;

export const HEARING_ROOM = 'meetings';
export const IMAGE = process.env.BROK_BOX_IMAGE || 'brok-box:1';
export const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const dockerPath = () => PLACES.find(file => fs.existsSync(file)) || 'docker';
export const installed = () => dockerPath() !== 'docker';
export const dockerEnv = () => ({
  ...process.env,
  PATH: [path.dirname(dockerPath()), IN_THE_APP, process.env.PATH || '/usr/bin:/bin'].join(':'),
});

export const boxName = (agentId: string) =>
  'brok-box-' +
  String(agentId)
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, LONGEST_NAME);

export const docker = (given: string[], timeout = 60_000) =>
  new Promise<DockerAnswer>(resolve =>
    execFile(dockerPath(), given, { timeout, env: dockerEnv() }, (error, out, err) =>
      resolve({ ok: !error, out: String(out).trim(), err: String(err) }),
    ),
  );

export const linesOf = (out: string) => out.split('\n').filter(Boolean);
const answersSomething = ({ ok, out }: DockerAnswer) => ok && out.length > 0;

export const askVersion = (timeout: number) => docker(['info', '--format', '{{.ServerVersion}}'], timeout);
export const isDockerUp = async (timeout: number) => answersSomething(await askVersion(timeout));
export const hasImage = async (timeout: number) =>
  answersSomething(await docker(['image', 'ls', '-q', IMAGE], timeout));
export const imageCan = async (skill: 'film' | 'hear') =>
  answersSomething(await docker(['image', 'ls', '-q', '--filter', `label=brok.${skill}=1`, IMAGE], 10_000));
