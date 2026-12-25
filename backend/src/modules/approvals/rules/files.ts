import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Platform from '../../../lib/platform.ts';
import type { ToolInput } from '../types.ts';

const FILE_TOOLS = new Set(['Write', 'Edit', 'MultiEdit', 'NotebookEdit']);
const RUNS_BY_ITSELF =
  /\/\.(git|ssh|husky|vscode|claude|github|config)\/|\/\.[^/]*rc$|\/\.(bash_|z)?profile$|\/\.zshenv$|\/LaunchAgents\//;

export const changesFiles = (tool: string) => FILE_TOOLS.has(tool);
export const runsByItself = (file: string) => RUNS_BY_ITSELF.test(file);

function withoutLinks(file: string) {
  let folder = path.dirname(file);
  const rest = [path.basename(file)];
  while (folder !== path.dirname(folder)) {
    try {
      return path.join(fs.realpathSync(folder), ...rest);
    } catch {
      rest.unshift(path.basename(folder));
      folder = path.dirname(folder);
    }
  }
  return file;
}

export function fileOf(agentId: string, input?: ToolInput | null) {
  const given = String(input?.file_path || input?.notebook_path || '');
  if (!given) return '';
  const fromHome = given.replace(/^~(?=\/)/, os.homedir());
  return withoutLinks(path.resolve(path.join(Platform.DATA, 'bots', agentId), fromHome));
}

export const fromHome = (file: string) =>
  file.startsWith(os.homedir()) ? '~' + file.slice(os.homedir().length) : file;
export const isWithin = (file: string, folder: string) =>
  file === folder || file.startsWith(folder.endsWith('/') ? folder : folder + '/');
export const isWideFolder = (folder: string) =>
  [os.homedir(), '/', Platform.DATA, path.dirname(os.homedir())].includes(folder);
