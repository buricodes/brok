import crypto from 'node:crypto';
import fs from 'node:fs';
import { pipeline } from 'node:stream/promises';

export async function isSignedBy(publicKey: string, file: string, signature: Buffer) {
  const check = crypto.createVerify('sha256');
  await pipeline(fs.createReadStream(file), check);
  return check.verify(publicKey, signature);
}
