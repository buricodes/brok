import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import { messageOf, writeLog } from '../lib/log.ts';

const FILE = path.join(os.homedir(), 'Library/Application Support/Brok/dictation.json');
const EXAMPLE = { words: ['Brok'], snippets: { 'my sign off': 'Best regards' } };

const dictionarySchema = z.looseObject({ snippets: z.record(z.string(), z.unknown()).nullish() });

function write(dictionary: object) {
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(dictionary, null, 2));
}

export function withSnippet(saved: unknown, name: string, text: string) {
  const { snippets } = dictionarySchema.parse(saved);
  return { ...Object(saved), snippets: { ...snippets, [name]: text } };
}

export function saveSnippet(name: string, text: string) {
  if (!name || !text) return false;
  try {
    const saved = fs.existsSync(FILE)
      ? JSON.parse(fs.readFileSync(FILE, 'utf8'))
      : { words: [], snippets: {} };
    write(withSnippet(saved, name, text));
    return true;
  } catch (error) {
    writeLog(`snippet not saved: ${messageOf(error)}`);
    return false;
  }
}

export function openDictionary() {
  if (!fs.existsSync(FILE)) write(EXAMPLE);
  spawn('open', ['-t', FILE], { stdio: 'ignore' }).on('error', () => {});
}
