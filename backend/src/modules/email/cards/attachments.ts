import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import * as Files from '../../../lib/files.ts';
import type { MailFile } from '../types.ts';

const FOLDER = path.join(Files.UPLOADS, 'mail');
const MOST_FILES = 30;
const MOST_BYTES = 20e6;

export function copyForMail(mailId: string, source: string, name?: string): MailFile {
  const stat = fs.statSync(source, { throwIfNoEntry: false });
  if (!stat?.isFile()) throw new Error(`There is no file at ${source}.`);
  const folder = path.join(FOLDER, mailId, crypto.randomBytes(4).toString('hex'));
  const file = path.join(folder, path.basename(name || source).replace(/[\0/]/g, '_'));
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  fs.copyFileSync(source, file);
  return { path: file, name: path.basename(file), size: stat.size };
}

export function fitsInMail(files: MailFile[]) {
  if (files.length > MOST_FILES) throw new Error('That is more than 30 files.');
  const bytes = files.reduce((sum, file) => sum + file.size, 0);
  if (bytes > MOST_BYTES)
    throw new Error(
      'Together the files are over 20 MB, which most mail servers refuse. Send a link instead.',
    );
  return files;
}

export function uploadedFile(asked: unknown) {
  const file = path.resolve(String(asked || ''));
  const isUploaded = file === Files.UPLOADS || file.startsWith(Files.UPLOADS + path.sep);
  if (!isUploaded) throw new Error('Could not find that file.');
  return file;
}
