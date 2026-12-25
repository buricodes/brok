import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SCRIPT = '#!/bin/sh\necho "$@" >> "$(dirname "$0")/shown.txt"\n';

export function useSilentMac() {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-silent-'));
  for (const program of ['osascript', 'notify-send'])
    fs.writeFileSync(path.join(folder, program), SCRIPT, { mode: 0o755 });
  process.on('exit', () => fs.rmSync(folder, { recursive: true, force: true }));
  const file = path.join(folder, 'shown.txt');
  return {
    settings: { PATH: `${folder}:${process.env.PATH}` },
    shown: () => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim().split('\n') : []),
  };
}
