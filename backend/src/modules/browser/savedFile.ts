import path from 'node:path';
import type { Given } from './types.ts';

const OWN_FOLDER = '.playwright-mcp';
const isHidden = (part: string) => /^\.+[^./]/.test(part) && part !== OWN_FOLDER;

export function checkSavedFile({ filename }: Given, folder: string) {
  if (typeof filename !== 'string') return;
  const inFolder = path.relative(folder, path.resolve(folder, filename));
  if (inFolder.split(path.sep).some(isHidden))
    throw new Error('Pick a file name without a dot in front. Hidden files hold keys and settings.');
}
