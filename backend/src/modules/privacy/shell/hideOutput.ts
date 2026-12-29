import fs from 'node:fs';
import { foldersIn, LineHider, secretsInEnvironment, secretsNear } from '../../../lib/secrets/index.ts';

const TELL_WHEN_WRITTEN = 4;
const end = process.argv[2]!;
const command = process.env.BROK_COMMAND || '';
const hider = new LineHider([
  ...secretsInEnvironment(process.env),
  ...secretsNear(foldersIn(command, process.cwd())),
]);
let unsure = '';

const write = (text: string, done?: () => void) => process.stdout.write(text, () => done?.());
const tell = () => {
  try {
    fs.writeSync(TELL_WHEN_WRITTEN, 'x');
  } catch {}
};

function startOfEnd(text: string) {
  for (let length = Math.min(end.length - 1, text.length); length > 0; length--)
    if (end.startsWith(text.slice(-length))) return length;
  return 0;
}

function hear(part: string) {
  const text = unsure + part;
  const endAt = text.indexOf(end);
  if (endAt >= 0) {
    unsure = text.slice(endAt + end.length);
    return write(hider.add(text.slice(0, endAt)) + hider.rest(), tell);
  }
  const held = startOfEnd(text);
  unsure = text.slice(text.length - held);
  write(hider.add(text.slice(0, text.length - held)));
}
const finish = () => write(hider.add(unsure) + hider.rest(), () => process.exit());

process.stdin.setEncoding('utf8');
process.stdin.on('data', (part: string) => hear(part));
process.stdin.on('end', finish);
process.on('SIGTERM', finish);
process.on('SIGINT', finish);
