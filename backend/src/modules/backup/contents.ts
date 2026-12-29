import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';

export const HOME = os.homedir();
const DATA = path.relative(HOME, Platform.DATA);
const BOT_CHATS = /Brok-bots-/;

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

const isRealFolder = (folder: string) => !!fs.lstatSync(folder, { throwIfNoEntry: false })?.isDirectory();
const namesIn = (folder: string) => (fs.existsSync(folder) ? fs.readdirSync(folder) : []);

function chatsOfBots(home: string) {
  const accounts = path.join(home, DATA, 'claude-accounts');
  return namesIn(accounts).flatMap(account => {
    const projects = path.join(accounts, account, 'projects');
    return namesIn(projects)
      .filter(project => BOT_CHATS.test(project))
      .map(project => path.relative(home, path.join(projects, project)));
  });
}

const partsIn = (home: string) =>
  [...DATA_PARTS.map(part => `${DATA}/${part}`), `Brok/${LIBRARY}`, ...chatsOfBots(home)].filter(part =>
    fs.existsSync(path.join(home, part)),
  );
export const whatToPack = () => partsIn(HOME);

function isReached(home: string, part: string) {
  const folders = part.split('/').slice(0, -1);
  if (!folders.every((_, place) => isRealFolder(path.join(home, ...folders.slice(0, place + 1)))))
    return false;
  return !fs.lstatSync(path.join(home, part)).isSymbolicLink();
}

export const whatToRestore = (unpacked: string) =>
  partsIn(unpacked).filter(part => isReached(unpacked, part));
