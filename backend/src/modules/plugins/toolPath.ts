import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const HOME = os.homedir();
const NODE_VERSIONS = path.join(HOME, '.nvm/versions/node');

function newestNode() {
  try {
    const [newest] = fs
      .readdirSync(NODE_VERSIONS)
      .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    return newest ? [path.join(NODE_VERSIONS, newest, 'bin')] : [];
  } catch {
    return [];
  }
}

export const toolPath = () =>
  [
    ...newestNode(),
    '/opt/homebrew/bin',
    '/usr/local/bin',
    path.join(HOME, '.local/bin'),
    path.join(HOME, '.cargo/bin'),
    process.env.PATH || '/usr/bin:/bin:/usr/sbin:/sbin',
  ].join(':');
