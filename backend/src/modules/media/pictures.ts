import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Files from '../../lib/files.ts';

interface Picture {
  name: string;
  bytes: Buffer<ArrayBuffer>;
  mime: string;
}

export function readPicture(place: string): Picture {
  const file = path.resolve(String(place).replace(/^~(?=\/)/, os.homedir()));
  if (!fs.existsSync(file)) throw new Error(`No such image: ${place}`);
  return { name: path.basename(file), bytes: fs.readFileSync(file), mime: Files.mime(file) || 'image/png' };
}

export const encoded = ({ bytes }: Picture) => bytes.toString('base64');
export const asAddress = (picture: Picture) => `data:${picture.mime};base64,${encoded(picture)}`;
export const attach = (form: FormData, field: string, { name, bytes, mime }: Picture) =>
  form.append(field, new Blob([bytes], { type: mime }), name);
