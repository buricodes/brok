import { execFile } from 'node:child_process';
import { z } from 'zod';
import { anything, asText } from '../lib/read.ts';
import { DRAFT_SCRIPT } from './draftScript.ts';

const DRAFT_MS = 50_000;

export const draftSchema = z.object({
  from: z.string(),
  to: asText,
  cc: asText,
  bcc: asText,
  subject: asText,
  body: asText,
  files: anything.transform(files => (Array.isArray(files) ? files.map(String) : [])),
  send: anything,
});

export const bareAddresses = (list: string) =>
  list
    .split(',')
    .map(each => (/<([^>]+)>/.exec(each)?.[1] || each).trim())
    .filter(Boolean)
    .join(',');

export function draftMail({ from, to, cc, bcc, subject, body, files, send }: z.output<typeof draftSchema>) {
  const people = [to, cc, bcc].map(bareAddresses);
  const given = [from, ...people, subject, body, send ? 'send' : 'keep', ...files];
  return new Promise<string | null>(resolve =>
    execFile(
      'osascript',
      ['-e', DRAFT_SCRIPT, ...given],
      { timeout: DRAFT_MS },
      (error, _output, problem) => {
        if (!error) return resolve(null);
        resolve(error.killed ? 'timeout' : String(problem || error.message));
      },
    ),
  );
}

export function draftProblem(problem: string) {
  const said = /error: ([^\n]*?)\s*\(-?\d+\)/.exec(problem)?.[1];
  return said || (/^timeout/.test(problem) ? 'timeout' : 'Mail could not do that.');
}
