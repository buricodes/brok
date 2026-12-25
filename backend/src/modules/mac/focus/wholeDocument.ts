import fs from 'node:fs';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { touchesSecret } from '../../approvals/index.ts';

export interface OpenDocument {
  file: string;
  text?: string;
  refused?: boolean;
  tooBig?: boolean;
  unreadable?: boolean;
}

const PLAIN_DOCUMENT =
  /\.(md|markdown|txt|text|log|csv|tsv|json|ya?ml|toml|ini|xml|html?|css|scss|[cm]?[jt]sx?|py|rb|go|rs|swift|java|kt|c|h|cc|cpp|hpp|m|mm|php|sql|sh|zsh|bash|fish|lua|r|tex|org|rst|srt|vtt)$/i;
const RICH_DOCUMENT = /\.(rtf|rtfd|docx?|odt|webarchive)$/i;
const FOLDER_DOCUMENT = /\.(rtfd|pages)$/i;
const MOST_BYTES = 2_000_000;
const LONGEST_TEXT = 60_000;
const CONVERT_MS = 8000;
const CONVERT_BYTES = 8 << 20;

const convertToText = (file: string) =>
  new Promise<string>(resolve =>
    execFile(
      '/usr/bin/textutil',
      ['-convert', 'txt', '-stdout', file],
      { timeout: CONVERT_MS, maxBuffer: CONVERT_BYTES },
      (error, out) => resolve(error ? '' : String(out)),
    ),
  );

function fileOf(address?: string) {
  if (!address || !/^file:/i.test(address)) return null;
  try {
    return fileURLToPath(address);
  } catch {
    return null;
  }
}

function factsOf(file: string) {
  try {
    return fs.statSync(file);
  } catch {
    return null;
  }
}

function readText(file: string) {
  if (PLAIN_DOCUMENT.test(file)) return fs.readFileSync(file, 'utf8');
  return RICH_DOCUMENT.test(file) ? convertToText(file) : null;
}

export async function wholeDocument(address?: string): Promise<OpenDocument | null> {
  const file = fileOf(address);
  if (!file) return null;
  if (touchesSecret('', 'Read', { file_path: file })) return { file, refused: true };
  const facts = factsOf(file);
  if (!facts || (!facts.isFile() && !FOLDER_DOCUMENT.test(file))) return null;
  if (facts.isFile() && facts.size > MOST_BYTES) return { file, tooBig: true };
  const text = await readText(file);
  if (text === null) return { file, unreadable: true };
  if (text.length <= LONGEST_TEXT) return { file, text };
  return { file, text: text.slice(0, LONGEST_TEXT) + '\n(cut here, the document goes on)' };
}
