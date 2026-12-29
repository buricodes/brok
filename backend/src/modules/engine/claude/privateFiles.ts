import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DATA } from '../../../lib/platform.ts';

export const RUNS = path.join(DATA, 'runs');

const ONLY_THE_USER = 0o600;
const FOLDER_OF_THE_USER = 0o700;
const IN_A_FILE: Record<string, string> = {
  '--mcp-config': '--mcp-config',
  '--append-system-prompt': '--append-system-prompt-file',
};
let isTidy = false;

function folderForRuns() {
  if (!isTidy) fs.rmSync(RUNS, { recursive: true, force: true });
  isTidy = true;
  fs.mkdirSync(RUNS, { recursive: true, mode: FOLDER_OF_THE_USER });
  return RUNS;
}

export function outOfSight(given: string[]) {
  const files: string[] = [];
  const keep = (text: string) => {
    const file = path.join(folderForRuns(), crypto.randomUUID());
    fs.writeFileSync(file, text, { mode: ONLY_THE_USER });
    files.push(file);
    return file;
  };
  const shown = given.map((word, at) => {
    if (IN_A_FILE[given[at - 1] ?? '']) return keep(word);
    return IN_A_FILE[word] ?? word;
  });
  return { shown, forget: () => files.forEach(file => fs.rmSync(file, { force: true })) };
}
