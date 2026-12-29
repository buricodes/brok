import fs from 'node:fs';
import path from 'node:path';
import { HOME, isFile } from '../../../lib/platform.ts';

const listed = (value: string) => value.split(path.delimiter).filter(Boolean);

export function namesIn(folder: string) {
  try {
    return fs.readdirSync(folder);
  } catch {
    return [];
  }
}

export function modelFolders() {
  if (process.env.BROK_MODEL_FOLDERS !== undefined) return listed(process.env.BROK_MODEL_FOLDERS);
  const cache = process.env.HF_HOME || path.join(HOME, '.cache/huggingface');
  return [
    process.env.HF_HUB_CACHE || path.join(cache, 'hub'),
    path.join(HOME, '.lmstudio/models'),
    path.join(HOME, '.cache/lm-studio/models'),
    path.join(HOME, 'Library/Caches/llama.cpp'),
    path.join(HOME, '.cache/llama.cpp'),
    path.join(HOME, 'Models'),
    path.join(HOME, 'models'),
  ];
}

function programFolders() {
  if (process.env.BROK_MODEL_PROGRAMS !== undefined) return listed(process.env.BROK_MODEL_PROGRAMS);
  const models = path.join(HOME, 'Models');
  return [
    ...namesIn(models).map(name => path.join(models, name, '.venv/bin')),
    path.join(HOME, '.local/bin'),
    ...listed(process.env.PATH ?? ''),
    '/opt/homebrew/bin',
    '/usr/local/bin',
  ];
}

export const findProgram = (name: string) =>
  programFolders()
    .map(folder => path.join(folder, name))
    .find(file => isFile(file));
