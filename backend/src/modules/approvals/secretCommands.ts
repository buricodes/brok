import os from 'node:os';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import { hasWildcard, holdsPrivate, mayMatchPersonal, mayMatchPrivate } from './privatePlaces.ts';
import { inPrivateData, keptByAnother } from './secretPaths.ts';

const BETWEEN_WORDS = /[\s;|&<>()=,]+/;
const SEARCHES_DEEP =
  /(^|[\s;|&(])((e|f|z)?grep\s([^;|&]*\s)?(-\w*r|--(dereference-)?recursive)|(rg|ag|ack|tar|zip|ditto|rsync)\s|cp\s([^;|&]*\s)?-\w*[ra])/i;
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

export function pathsIn(agentId: string, command: string) {
  const words = plain(command)
    .split(BETWEEN_WORDS)
    .map(word => word.replaceAll(SPACE_IN_NAME, ' ').replace(/^~(?=\/|$)/, os.homedir()));
  let folder = path.join(Platform.DATA, 'bots', agentId);
  return words.flatMap((word, place) => {
    const isFolder = words[place - 1] === 'cd';
    const isPath = isFolder || word.includes('/') || word.includes('..') || hasWildcard(word);
    if (!isPath || !word) return [];
    const file = path.resolve(folder, word);
    if (isFolder) folder = file;
    return [file];
  });
}

export const reachesPrivateData = (agentId: string, command: unknown) =>
  pathsIn(agentId, String(command || '')).some(
    file =>
      inPrivateData(file) ||
      keptByAnother(agentId, file) ||
      (hasWildcard(file) && mayMatchPrivate(agentId, file)),
  );

export const reachesPersonal = (agentId: string, command: unknown) =>
  pathsIn(agentId, String(command || '')).some(mayMatchPersonal);

export function searchesTooMuch(agentId: string, command: unknown) {
  const written = String(command || '');
  return SEARCHES_DEEP.test(written) && pathsIn(agentId, written).some(holdsPrivate);
}
