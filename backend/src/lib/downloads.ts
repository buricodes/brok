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

const isTaken = (problem: unknown) => (problem as NodeJS.ErrnoException).code === 'EEXIST';

export function putInFreePlace(wanted: string, put: (place: string) => void) {
  const { dir, name, ext } = path.parse(wanted);
  for (let count = 1; ; count++) {
    const place = path.join(dir, `${name}${count > 1 ? ` ${count}` : ''}${ext}`);
    try {
      put(place);
      return place;
    } catch (problem) {
      if (!isTaken(problem)) throw problem;
    }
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
