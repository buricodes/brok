import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

export function writeLog(message: string) {
  try {
    const file = path.join(os.homedir(), 'Brok/flow-insert.log');
    fs.appendFileSync(file, `${new Date().toString()} ${message}\n`);
  } catch {}
}
