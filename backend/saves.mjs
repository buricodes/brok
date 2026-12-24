import fs from 'node:fs';
import path from 'node:path';
import * as Platform from './platform.mjs';

export function freeName(dir, base, ext) {
  for (let n = 1; ; n++) {
    const f = path.join(dir, `${base}${n > 1 ? ' ' + n : ''}.${ext}`);
    if (!fs.existsSync(f)) return f;
  }
}
export const safeName = s =>
  String(s)
    .replace(/[/\\:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '')
    .slice(0, 80) || 'Brok';
export const downloads = () => {
  const d = path.join(Platform.HOME, 'Downloads');
  fs.mkdirSync(d, { recursive: true });
  return d;
};
