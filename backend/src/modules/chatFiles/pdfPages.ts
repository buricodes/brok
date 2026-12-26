import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import * as Platform from '../../lib/platform.ts';

const run = promisify(execFile);
const TIMEOUT_MS = 10_000;
const LONGEST_TEXT = 8_000_000;
const COUNT_ON_MAC = `ObjC.import('Quartz');
function run([file]) {
  const pages = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(file));
  return pages.isNil() ? '' : String(pages.pageCount);
}`;

const TEXT_ON_MAC = `ObjC.import('Quartz');
function run([file]) {
  const pages = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(file));
  return pages.isNil() || pages.string.isNil() ? '' : pages.string.js;
}`;

const LIMITS = { timeout: TIMEOUT_MS, maxBuffer: LONGEST_TEXT };

const askMac = (script: string, file: string) =>
  run('/usr/bin/osascript', ['-l', 'JavaScript', '-e', script, file], LIMITS);
const askCount = (file: string) =>
  Platform.MAC ? askMac(COUNT_ON_MAC, file) : run('pdfinfo', [file], LIMITS);
const askText = (file: string) =>
  Platform.MAC ? askMac(TEXT_ON_MAC, file) : run('pdftotext', [file, '-'], LIMITS);

let latest: Promise<unknown> = Promise.resolve();
function askInTurn(ask: typeof askCount, file: string) {
  const answer = latest.then(() => ask(file)).catch(() => null);
  latest = answer;
  return answer;
}

export async function pagesIn(file: string) {
  const answer = await askInTurn(askCount, file);
  const count = Number(/^(?:Pages:\s*)?(\d+)\s*$/m.exec(answer?.stdout ?? '')?.[1]);
  return count || null;
}

export const textInPdf = async (file: string) => (await askInTurn(askText, file))?.stdout ?? '';
