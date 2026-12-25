import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../../lib/platform.ts';
import type { Dictionary } from '../types.ts';

const FILE = path.join(Platform.DATA, 'dictation.json');
const LONGEST_TERM = 40;
const MOST_WORDS_IN_TERM = 4;

export const isUsableTerm = (term: string) =>
  term.length > 1 &&
  term.length <= LONGEST_TERM &&
  term.split(/\s+/).length <= MOST_WORDS_IN_TERM &&
  !/[<>{}[\]\\]/.test(term);

export function read(): Dictionary {
  try {
    const saved = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return {
      ...saved,
      words: saved.words || [],
      snippets: saved.snippets || {},
      learned: saved.learned || [],
    };
  } catch {
    return { words: [], snippets: {}, learned: [] };
  }
}

export function canRewrite() {
  if (!fs.existsSync(FILE)) return true;
  try {
    JSON.parse(fs.readFileSync(FILE, 'utf8'));
    return true;
  } catch {
    return false;
  }
}

export function write(dictionary: Dictionary) {
  fs.writeFileSync(FILE + '.tmp', JSON.stringify(dictionary, null, 2));
  fs.renameSync(FILE + '.tmp', FILE);
}
