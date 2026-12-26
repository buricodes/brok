import fs from 'node:fs';
import path from 'node:path';
import type { SavePhoto } from '../../../../shared/photoAsk.ts';
import { downloads, putInFreePlace, safeName } from '../../lib/downloads.ts';

const ENDINGS: Record<string, string> = { png: 'png', jpeg: 'jpg', jpg: 'jpg', gif: 'gif', webp: 'webp' };

export function savePhoto({ picture, name }: SavePhoto) {
  const [, kind = '', data] = /^data:image\/(png|jpe?g|gif|webp);base64,(.+)$/.exec(picture) ?? [];
  if (!data) throw new Error('That picture could not be saved.');
  const wanted = `${safeName(path.parse(name).name) || 'Picture'}.${ENDINGS[kind]}`;
  putInFreePlace(path.join(downloads(), wanted), place =>
    fs.writeFileSync(place, Buffer.from(data, 'base64'), { flag: 'wx' }),
  );
}
