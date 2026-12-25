import fs from 'node:fs';
import path from 'node:path';
import { mailboxIn, mailFolder, readIndex } from './files.ts';

const DEEPEST = 9;
const LINE_END = 10;
const SHARD_SIZE = 1000;
const MAILBOX_OF =
  'SELECT mb.url AS url FROM messages m JOIN mailboxes mb ON mb.ROWID = m.mailbox WHERE m.ROWID = ?';

function listFolder(folder: string) {
  try {
    return fs.readdirSync(folder, { withFileTypes: true });
  } catch {
    return [];
  }
}

function findBelow(folder: string, names: string[], depth = 0): string | null {
  if (depth > DEEPEST) return null;
  const entries = listFolder(folder);
  const here = entries.find(entry => entry.isFile() && names.includes(entry.name));
  if (here) return path.join(folder, here.name);
  for (const entry of entries) {
    const found = entry.isDirectory() && findBelow(path.join(folder, entry.name), names, depth + 1);
    if (found) return found;
  }
  return null;
}

function findInStores(mailbox: string, names: string[], id: number) {
  const shard = id >= SHARD_SIZE ? [...String(Math.floor(id / SHARD_SIZE))].reverse() : [];
  try {
    return fs
      .readdirSync(mailbox)
      .map(store => path.join(mailbox, store, 'Data', ...shard, 'Messages'))
      .flatMap(folder => names.map(name => path.join(folder, name)))
      .find(file => fs.existsSync(file));
  } catch {
    return undefined;
  }
}

export function messageIn(file: Buffer) {
  const lineEnd = file.indexOf(LINE_END);
  const size = Number(file.subarray(0, lineEnd).toString().trim());
  return file.subarray(lineEnd + 1, lineEnd + 1 + (size || file.length));
}

export function mailSource(id: number) {
  const url = readIndex(index => index.prepare(MAILBOX_OF).get(id)?.url);
  const root = mailFolder();
  if (!url || !root) return null;
  const { account, path: box } = mailboxIn(url);
  const mailbox = path.join(root, account, ...box.split('/').map(part => `${part}.mbox`));
  const names = [`${id}.emlx`, `${id}.partial.emlx`];
  const file =
    findInStores(mailbox, names, id) ||
    findBelow(mailbox, names) ||
    findBelow(path.join(root, account), names);
  return file ? messageIn(fs.readFileSync(file)) : null;
}
