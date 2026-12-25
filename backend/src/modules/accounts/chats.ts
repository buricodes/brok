import fs from 'node:fs';
import path from 'node:path';
import { chatsIn, folderOf, isUsable } from './folders.ts';

const BOT_FOLDERS = /Brok-bots-/;
const endingOf = (agentId: string) => '-' + String(agentId).replace(/[^A-Za-z0-9]/g, '-');
const isBotFolder = (name: string, agentId?: string) =>
  BOT_FOLDERS.test(name) && (!agentId || name.endsWith(endingOf(agentId)));

export function copyChats(from: string | null, to: string | null, agentId?: string) {
  const source = chatsIn(from);
  const target = chatsIn(to);
  if (!fs.existsSync(source) || source === target) return 0;
  const folders = fs.readdirSync(source).filter(name => isBotFolder(name, agentId));
  for (const name of folders)
    fs.cpSync(path.join(source, name), path.join(target, name), {
      recursive: true,
      force: false,
      errorOnExist: false,
    });
  return folders.length;
}

export function carrySession(
  agentId: string,
  sessionId: string | null | undefined,
  from: string,
  to: string,
) {
  if (!sessionId || from === to || !isUsable(from)) return;
  const source = chatsIn(folderOf(from));
  const target = chatsIn(folderOf(to));
  const home = fs.existsSync(source) && fs.readdirSync(source).find(name => isBotFolder(name, agentId));
  if (!home) return;
  for (const part of [`${sessionId}.jsonl`, sessionId]) {
    const file = path.join(source, home, part);
    if (fs.existsSync(file)) fs.cpSync(file, path.join(target, home, part), { recursive: true });
  }
}
