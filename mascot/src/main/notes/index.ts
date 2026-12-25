import { execFile } from 'node:child_process';
import { NOTES_SCRIPT } from './script.ts';

const ANSWER_MS = 60_000;
const LONGEST_ANSWER = 20 * 1024 * 1024;
const LONGEST_PROBLEM = 300;

export interface NotesProblem {
  denied?: boolean;
  error?: string;
}

export function readProblem(problem: string): NotesProblem {
  if (/-1743|not allowed|Not authori/i.test(problem)) return { denied: true };
  if (/-1728|Can.t get/i.test(problem)) return { error: 'That note was not found.' };
  return { error: problem.trim().split('\n').at(-1)?.slice(0, LONGEST_PROBLEM) };
}

function readAnswer(output: string): unknown {
  try {
    return JSON.parse(output);
  } catch {
    return { error: 'Notes gave an unexpected answer.' };
  }
}

export const askNotes = (question: unknown) =>
  new Promise<unknown>(resolve =>
    execFile(
      '/usr/bin/osascript',
      ['-l', 'JavaScript', '-e', NOTES_SCRIPT, JSON.stringify(question)],
      { timeout: ANSWER_MS, maxBuffer: LONGEST_ANSWER },
      (error, output, problem) =>
        resolve(error ? readProblem(String(problem || error.message)) : readAnswer(output)),
    ),
  );
