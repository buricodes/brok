import crypto from 'node:crypto';
import * as Skills from '../../skills/index.ts';
import type { BotFile, ShareChoice } from '../types.ts';
import { findPrivate } from './findPrivate.ts';
import { freeBotName, makeNewcomer } from './newcomer.ts';
import { addReadyById, listReady, sayHello, undoReady } from './ready.ts';
import { readFile } from './readFile.ts';
import { sharedBot, sharedRoutines, skillsWithMoreFiles } from './sharedTexts.ts';
import { saveFile, shareFile } from './writeFile.ts';

interface ForBot {
  id?: unknown;
}

const MOST_OPEN = 10;
const OK = { ok: true };
const openFiles = new Map<string, BotFile>();

async function lookBeforeSharing({ id }: ForBot) {
  const bot = sharedBot(id);
  const { ok, found } = await findPrivate(bot);
  return {
    skills: Skills.list(bot.id).map(({ name }) => name),
    routines: sharedRoutines(bot).map(({ name }) => name),
    extras: skillsWithMoreFiles(bot),
    checked: ok,
    found: found.map(({ text: _, ...shown }) => shown),
  };
}

function openFile({ text }: { text?: unknown }) {
  const file = readFile(text);
  const key = crypto.randomBytes(8).toString('hex');
  if (openFiles.size > MOST_OPEN) openFiles.delete(openFiles.keys().next().value!);
  openFiles.set(key, file);
  return { key, bot: file, as: freeBotName(file.name) };
}
function addFromFile({ key }: { key?: unknown }) {
  const file = openFiles.get(String(key));
  if (!file) throw new Error('Open the file once more');
  openFiles.delete(String(key));
  return { id: makeNewcomer(file, 'import').id };
}

export const OPS = {
  'bot-share': lookBeforeSharing,
  'bot-file': async (choice: ShareChoice) => ({ file: await shareFile(choice) }),
  'bot-save': saveFile,
  'bot-open': openFile,
  'bot-add': addFromFile,
  ready: () => ({ list: listReady() }),
  'ready-add': ({ id }: ForBot) => ({ id: addReadyById(id).id }),
  'ready-undo': ({ id }: ForBot) => {
    undoReady(id);
    return OK;
  },
  'ready-hello': ({ id }: ForBot) => {
    sayHello(id);
    return OK;
  },
};
