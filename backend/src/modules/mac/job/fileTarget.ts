import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { touchesSecret } from '../../approvals/index.ts';
import type { Job } from './types.ts';

const KINDS = new Set(['.md', '.markdown', '.txt', '.html', '.csv']);
const READ_AS_ORDERS = /^(claude|agents|gemini|skill|copilot-instructions)(\.local)?\.(md|markdown|txt)$/i;

export interface FileTarget {
  file: string;
  kind: string;
  isThere: boolean;
  isForAgents: boolean;
}

const realFolder = (folder: string): string => {
  if (fs.existsSync(folder)) return fs.realpathSync(folder);
  return path.join(realFolder(path.dirname(folder)), path.basename(folder));
};

function fullPath(to: unknown) {
  const given = String(to || '').trim();
  if (!given) throw new Error('save needs to: the full path of the file.');
  const open = given.replace(/^file:\/\//i, '').replace(/^~(?=\/)/, os.homedir());
  if (!path.isAbsolute(open)) throw new Error('to has to start with / or ~, such as ~/Downloads/plan.md.');
  if (/\/$/.test(open)) throw new Error('to needs the name of the file as well, not only the folder.');
  return path.normalize(path.extname(open) ? open : `${open}.md`);
}

function refusePrivate(job: Job, file: string) {
  const inside = path.relative(fs.realpathSync(os.homedir()), file);
  const parts = inside.split(path.sep);
  if (parts[0] === '..' || path.isAbsolute(inside))
    throw new Error("Files can only be saved in the user's own folders.");
  const isHidden = parts.some(part => part.startsWith('.')) || parts[0] === 'Library';
  if (isHidden || touchesSecret(job.agentId, 'Write', { file_path: file }))
    throw new Error('That place is private or belongs to the system. Save it somewhere else.');
}

export function fileTarget(job: Job, to: unknown): FileTarget {
  const asked = fullPath(to);
  const file = path.join(realFolder(path.dirname(asked)), path.basename(asked));
  refusePrivate(job, file);
  const kind = path.extname(file).toLowerCase();
  if (!KINDS.has(kind)) throw new Error('save writes .md, .txt, .html and .csv files only.');
  const facts = fs.lstatSync(file, { throwIfNoEntry: false });
  if (facts && !facts.isFile()) throw new Error('There is a folder or a shortcut with that name already.');
  return { file, kind, isThere: !!facts, isForAgents: READ_AS_ORDERS.test(path.basename(file)) };
}
