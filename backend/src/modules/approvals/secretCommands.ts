import os from 'node:os';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import { inPrivateData, keptByAnother } from './secretPaths.ts';

const BETWEEN_WORDS = /[\s;|&<>()=,]+/;
const SPACE_IN_NAME = '\u0000';

function plain(command: string) {
  return command
    .replace(/\\\n/g, '')
    .replace(/\\(.)/g, '$1')
    .replace(/["']/g, '')
    .replace(/\$(BROK_DATA\b|\{BROK_DATA\})/g, Platform.DATA)
    .replace(/\$(HOME\b|\{HOME\})/g, os.homedir())
    .replaceAll('Application Support', `Application${SPACE_IN_NAME}Support`);
}

export function reachesPrivateData(agentId: string, command: unknown) {
  const words = plain(String(command || ''))
    .split(BETWEEN_WORDS)
    .map(word => word.replaceAll(SPACE_IN_NAME, ' ').replace(/^~(?=\/|$)/, os.homedir()));
  let folder = path.join(Platform.DATA, 'bots', agentId);
  return words.some((word, place) => {
    const isFolder = words[place - 1] === 'cd';
    const isPath = isFolder || word.includes('/') || word.includes('..');
    if (!isPath || !word) return false;
    const file = path.resolve(folder, word);
    if (isFolder) folder = file;
    return inPrivateData(file) || keptByAnother(agentId, file);
  });
}
