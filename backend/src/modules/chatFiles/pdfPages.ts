import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import * as Platform from '../../lib/platform.ts';

const run = promisify(execFile);
const TIMEOUT_MS = 10_000;
const COUNT_ON_MAC = `ObjC.import('Quartz');
function run([file]) {
  const pages = $.PDFDocument.alloc.initWithURL($.NSURL.fileURLWithPath(file));
  return pages.isNil() ? '' : String(pages.pageCount);
}`;

const ask = (file: string) =>
  Platform.MAC
    ? run('/usr/bin/osascript', ['-l', 'JavaScript', '-e', COUNT_ON_MAC, file], { timeout: TIMEOUT_MS })
    : run('pdfinfo', [file], { timeout: TIMEOUT_MS });

let latest: Promise<unknown> = Promise.resolve();
function askInTurn(file: string) {
  const answer = latest.then(() => ask(file)).catch(() => null);
  latest = answer;
  return answer;
}

export async function pagesIn(file: string) {
  const answer = await askInTurn(file);
  const count = Number(/^(?:Pages:\s*)?(\d+)\s*$/m.exec(answer?.stdout ?? '')?.[1]);
  return count || null;
}
