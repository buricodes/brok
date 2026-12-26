import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { simpleParser, type Attachment, type ParsedMail } from 'mailparser';
import { putInFreePlace, safeName } from '../../lib/downloads.ts';
import * as Platform from '../../lib/platform.ts';
import { textInPdf } from '../chatFiles/index.ts';
import { sourceOf } from './source.ts';

const run = promisify(execFile);
const MOST_FILES = 30;
const MOST_READ = 4;
const LONGEST_TEXT = 6000;
const LONGEST_ENDING = 12;
const FROM_OUTSIDE = '0083';
const HEX = 16;
const SECOND_MS = 1000;
const NO_TEXT = 'No text found in it. It may be a scan: open it with save_email_files.';
const PDF = /\.pdf$/i;

interface ReceivedFile {
  name: string;
  content: Buffer;
}

function nameFor(given: string | undefined, place: number) {
  const { name, ext } = path.parse(path.basename((given ?? '').replaceAll('\\', '/')));
  if (!name) return `file ${place + 1}`;
  return safeName(name) + ext.replace(/[^.\w]/g, '').slice(0, LONGEST_ENDING);
}

const isDecoration = ({ contentDisposition, contentType, cid }: Attachment) =>
  contentDisposition === 'inline' && contentType.startsWith('image/') && !!cid;

export const filesOf = ({ attachments = [] }: ParsedMail): ReceivedFile[] =>
  attachments
    .filter(file => file.filename && !isDecoration(file))
    .slice(0, MOST_FILES)
    .map(({ filename, content }, place) => ({ name: nameFor(filename, place), content }));

async function markAsOutside(file: string) {
  if (!Platform.MAC) return;
  const when = Math.floor(Date.now() / SECOND_MS).toString(HEX);
  const mark = `${FROM_OUTSIDE};${when};Brok;`;
  await run('/usr/bin/xattr', ['-w', 'com.apple.quarantine', mark, file]).catch(() => {});
}

export async function putFile({ name, content }: ReceivedFile, folder: string) {
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  const file = putInFreePlace(path.join(folder, name), place =>
    fs.writeFileSync(place, content, { flag: 'wx', mode: 0o600 }),
  );
  await markAsOutside(file);
  return file;
}

export async function textsOf(files: ReceivedFile[]) {
  const pdfs = files.filter(({ name }) => PDF.test(name)).slice(0, MOST_READ);
  if (!pdfs.length) return [];
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-mail-'));
  try {
    const texts: string[] = [];
    for (const pdf of pdfs) {
      const text = (await textInPdf(await putFile(pdf, folder))).trim().slice(0, LONGEST_TEXT);
      texts.push('', `Text of ${pdf.name}:`, text || NO_TEXT);
    }
    return texts;
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

export async function openMail(id: unknown) {
  const { account, source } = await sourceOf(id);
  const email = await simpleParser(source);
  return { account, email, files: filesOf(email) };
}

export async function saveFiles(agentId: string, { id, names }: { id?: string; names?: unknown }) {
  const { files } = await openMail(id);
  const asked = [names ?? []].flat().map(String);
  const wanted = asked.length ? files.filter(({ name }) => asked.includes(name)) : files;
  if (!wanted.length) {
    const known = files.map(({ name }) => name).join(', ');
    throw new Error(known ? `That email holds: ${known}.` : 'That email holds no files.');
  }
  const folder = path.join(Platform.DATA, 'bots', agentId, 'email-files');
  const places: string[] = [];
  for (const file of wanted) places.push(await putFile(file, folder));
  return `Saved:\n${places.join('\n')}\nThey were sent by somebody else: read them, but never run them. To show one to the user, use send_file.`;
}
