import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const MAIL = path.join(os.homedir(), 'Library/Mail');
const INDEX = 'MailData/Envelope Index';

export function mailFolder() {
  const [newest] = fs
    .readdirSync(MAIL)
    .filter(name => /^V\d+$/.test(name))
    .sort((a, b) => Number(b.slice(1)) - Number(a.slice(1)));
  return newest ? path.join(MAIL, newest) : null;
}

const isMissing = (error: unknown) => error instanceof Error && 'code' in error && error.code === 'ENOENT';

export function mailAccess() {
  try {
    const folder = mailFolder();
    return folder && fs.existsSync(path.join(folder, INDEX)) ? 'ok' : 'none';
  } catch (error) {
    return isMissing(error) ? 'none' : 'denied';
  }
}

export function readIndex<Result>(read: (index: DatabaseSync) => Result) {
  const index = new DatabaseSync(path.join(mailFolder() ?? MAIL, INDEX), { readOnly: true });
  try {
    return read(index);
  } finally {
    index.close();
  }
}

export function mailboxIn(address: unknown) {
  try {
    const { host, username, pathname } = new URL(String(address));
    return { account: host || username, path: decodeURIComponent(pathname.replace(/^\//, '')) };
  } catch {
    return { account: '', path: '' };
  }
}
