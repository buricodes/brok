import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';

export const HOME = os.homedir();
const DATA = path.relative(HOME, Platform.DATA);
const BOT_CHATS = /Brok-bots-/;
const DEEPEST_FOLDER = 8;

const DATA_PARTS = [
  'brok-db.json',
  'config.json',
  'dictation.json',
  'bots',
  'uploads',
  'meetings',
  'day',
  'pages',
  'lighter',
];
const LIBRARY = 'library';
const RESTORED_PARTS = new Set([...DATA_PARTS, LIBRARY]);

const namesIn = (folder: string) => (fs.existsSync(folder) ? fs.readdirSync(folder) : []);

function chatsOfBots() {
  const accounts = path.join(HOME, DATA, 'claude-accounts');
  return namesIn(accounts).flatMap(account => {
    const projects = path.join(accounts, account, 'projects');
    return namesIn(projects)
      .filter(project => BOT_CHATS.test(project))
      .map(project => path.relative(HOME, path.join(projects, project)));
  });
}

export const whatToPack = () =>
  [...DATA_PARTS.map(part => `${DATA}/${part}`), `Brok/${LIBRARY}`, ...chatsOfBots()].filter(part =>
    fs.existsSync(path.join(HOME, part)),
  );

export function whatToRestore(unpacked: string) {
  const parts: string[] = [];
  const search = (folder: string, depth: number) => {
    for (const entry of fs.readdirSync(path.join(unpacked, folder), { withFileTypes: true })) {
      const part = path.join(folder, entry.name);
      if (RESTORED_PARTS.has(entry.name) || BOT_CHATS.test(entry.name)) parts.push(part);
      else if (entry.isDirectory() && depth < DEEPEST_FOLDER) search(part, depth + 1);
    }
  };
  search('', 0);
  return parts;
}
