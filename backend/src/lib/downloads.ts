import fs from 'node:fs';
import path from 'node:path';
import * as Platform from './platform.ts';

const LONGEST_NAME = 80;

export function freeName(folder: string, name: string, ending: string) {
  for (let i = 1; ; i++) {
    const file = path.join(folder, `${name}${i > 1 ? ' ' + i : ''}.${ending}`);
    if (!fs.existsSync(file)) return file;
  }
}

export const safeName = (name: unknown) =>
  String(name)
    .replace(/[/\\:*?"<>|\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '')
    .slice(0, LONGEST_NAME) || 'Brok';

export function downloads() {
  const folder = path.join(Platform.HOME, 'Downloads');
  fs.mkdirSync(folder, { recursive: true });
  return folder;
}
