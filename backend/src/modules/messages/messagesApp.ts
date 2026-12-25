import { execFile } from 'node:child_process';

const SEND_MS = 20_000;

const insideQuotes = (text: string) => text.replace(/\\/g, '\\\\').replace(/"/g, '\\"');

const sendScript = (to: string, body: string) =>
  [
    'tell application "Messages"',
    '  set targetService to 1st account whose service type = iMessage',
    `  set targetBuddy to participant "${insideQuotes(to)}" of targetService`,
    `  send "${insideQuotes(body)}" to targetBuddy`,
    'end tell',
  ].join('\n');

export function sendWithMessages(to: unknown, body: unknown) {
  const script = sendScript(String(to), String(body));
  return new Promise<void>((resolve, reject) =>
    execFile('/usr/bin/osascript', ['-e', script], { timeout: SEND_MS }, (error, _output, problem) => {
      if (!error) return resolve();
      reject(new Error(String(problem || error.message).trim() || 'messages_send_timed_out'));
    }),
  );
}
