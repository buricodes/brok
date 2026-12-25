import { createPrivateKey, sign } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const KEY = path.resolve(import.meta.dirname, '../build/update-key.pem');

export function signRelease(file) {
  if (!fs.existsSync(KEY)) throw new Error('build/update-key.pem is missing. Restore it from your copy.');
  const signature = `${file}.sig`;
  fs.writeFileSync(signature, sign('sha256', fs.readFileSync(file), createPrivateKey(fs.readFileSync(KEY))));
  return signature;
}
