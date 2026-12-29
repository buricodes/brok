import { createPrivateKey, sign } from 'node:crypto';
import fs from 'node:fs';
import { readUpdateKey } from './updatekey.mjs';

let key;

export function signRelease(file) {
  key ??= createPrivateKey(readUpdateKey());
  const signature = `${file}.sig`;
  fs.writeFileSync(signature, sign('sha256', fs.readFileSync(file), key));
  return signature;
}
