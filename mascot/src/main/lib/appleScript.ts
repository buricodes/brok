import { execFile } from 'node:child_process';

const USUAL_MS = 6000;

export const runAppleScript = (script: string) =>
  new Promise<string>(resolve =>
    execFile('/usr/bin/osascript', ['-e', script], { timeout: USUAL_MS }, (error, output) =>
      resolve(error ? '' : String(output).trim()),
    ),
  );
