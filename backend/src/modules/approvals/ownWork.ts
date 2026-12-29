import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import * as BotComputer from '../computers/index.ts';
import { fileOf } from './rules/files.ts';
import { leavesPlainSkill } from './skillText.ts';
import type { ToolInput } from './types.ts';

const LIBRARY = path.join(os.homedir(), 'Brok/library');
const LIBRARY_INDEX = /^index\.(json|md)$/;
const OWN_SKILL = /^\.claude\/skills\/[^/.]+\/[^.]/;
const STARTS_SOMETHING = /(^|\/)(\.[^/]*|head|claude(\.local)?\.md)(\/|$)/i;

const isLink = (file: string) => !!fs.lstatSync(file, { throwIfNoEntry: false })?.isSymbolicLink();
const realFolder = (agentId: string, folder: string) =>
  path.dirname(fileOf(agentId, { file_path: path.join(folder, 'any') }));
const isIn = (folder: string, file: string) => file.startsWith(folder + '/');

export function isOnOwnComputer(agentId: string, tool: string, input: ToolInput) {
  if (tool !== 'Bash') return false;
  const command = String(input.command || '').trim();
  const start = BotComputer.shellPrefix(agentId) + " '";
  return (
    command.startsWith(start) &&
    command.endsWith("'") &&
    command.length > start.length &&
    !command.slice(start.length, -1).includes("'")
  );
}

function isPlainWork(inside: string, file: string, input: ToolInput) {
  if (!OWN_SKILL.test(inside)) return !STARTS_SOMETHING.test(inside);
  return leavesPlainSkill(file, input);
}

export function isFromBots(agentId: string, given: unknown) {
  const file = fileOf(agentId, { file_path: String(given || '') });
  const folders = [path.join(Platform.DATA, 'bots', agentId), LIBRARY].map(folder =>
    realFolder(agentId, folder),
  );
  return !isLink(file) && folders.some(folder => isIn(folder, file));
}

export function isOwnFile(agentId: string, input: ToolInput) {
  const file = fileOf(agentId, input);
  if (isLink(file)) return false;
  const own = realFolder(agentId, path.join(Platform.DATA, 'bots', agentId));
  if (isIn(own, file)) return isPlainWork(file.slice(own.length + 1), file, input);
  return isIn(realFolder(agentId, LIBRARY), file) && LIBRARY_INDEX.test(path.basename(file));
}
