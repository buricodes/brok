import fs from 'node:fs';
import path from 'node:path';
import { get, parse, textOf } from '../../webRead/index.ts';
import type { OwnTool } from '../types.ts';
import { runCommand } from './shellCommand.ts';

interface CommandInput {
  command: string;
}
interface FileInput {
  file_path: string;
}
interface WriteInput extends FileInput {
  content: string;
}
interface EditInput extends FileInput {
  old_string: string;
  new_string: string;
}
interface PageInput {
  url: string;
}

const FILE_MAX = 100_000;
const PAGE_MAX = 30_000;
const IS_MAC = process.platform === 'darwin';
const TEXT = { type: 'string' };

const fullPath = (file: string, cwd: string) =>
  path.isAbsolute(file) ? file : path.join(cwd, file.replace(/^~(?=\/)/, process.env.HOME!));

const readFile = (input: FileInput, { cwd }: { cwd: string }) =>
  fs.readFileSync(fullPath(input.file_path, cwd), 'utf8').slice(0, FILE_MAX);

function writeFile(input: WriteInput, { cwd }: { cwd: string }) {
  const file = fullPath(input.file_path, cwd);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, input.content);
  return `Wrote ${file}`;
}

function editFile(input: EditInput, { cwd }: { cwd: string }) {
  const file = fullPath(input.file_path, cwd);
  const text = fs.readFileSync(file, 'utf8');
  if (!text.includes(input.old_string)) throw new Error('old_string not found');
  fs.writeFileSync(file, text.replace(input.old_string, input.new_string));
  return `Edited ${file}`;
}

async function fetchPage({ url }: PageInput) {
  const page = await get(url);
  const isMarkup = /html|xml/i.test(page.type) || page.text.trimStart().startsWith('<');
  const words = isMarkup ? textOf(parse(page.text)) : page.text;
  const text = words.replace(/\s+/g, ' ').slice(0, PAGE_MAX);
  return `[${page.status}]\n${text}`;
}

export const OWN_TOOLS: OwnTool[] = [
  {
    name: 'Bash',
    description: `Run a shell command (${IS_MAC ? 'zsh' : 'bash'}) on this ${IS_MAC ? 'Mac' : 'computer'}. Returns stdout/stderr and exit code.`,
    inputSchema: {
      type: 'object',
      required: ['command'],
      properties: {
        command: TEXT,
        description: { type: 'string', description: 'What it does, in a few words' },
      },
    },
    run: (input: CommandInput, talk) => runCommand(input.command, talk.cwd, talk.env),
  },
  {
    name: 'Read',
    description: 'Read a text file.',
    inputSchema: { type: 'object', required: ['file_path'], properties: { file_path: TEXT } },
    run: readFile,
  },
  {
    name: 'Write',
    description: 'Create or overwrite a file.',
    inputSchema: {
      type: 'object',
      required: ['file_path', 'content'],
      properties: { file_path: TEXT, content: TEXT },
    },
    run: writeFile,
  },
  {
    name: 'Edit',
    description: 'Replace an exact string in a file.',
    inputSchema: {
      type: 'object',
      required: ['file_path', 'old_string', 'new_string'],
      properties: { file_path: TEXT, old_string: TEXT, new_string: TEXT },
    },
    run: editFile,
  },
  {
    name: 'WebFetch',
    description: 'Fetch a web page or API URL (GET) and return its text.',
    inputSchema: { type: 'object', required: ['url'], properties: { url: TEXT } },
    run: fetchPage,
  },
];
