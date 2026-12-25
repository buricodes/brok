import { openedBotSchema } from '@shared/botFile.ts';
import { callBrok } from '@/lib/api.ts';
import { pickFiles } from '@/lib/pickFiles.ts';
import { dialogStore } from '../state/dialog.ts';
import { attempt, note } from '../state/note.ts';
import { showPlace } from './places.ts';

const LARGEST_FILE = 2e6;
const isBotFile = ({ name }: File) => /\.brokbot$/i.test(name);

export const openBotText = (text: string) =>
  attempt(async () => {
    dialogStore.close();
    showPlace('friend', { friend: await callBrok('bot-open', { text }, openedBotSchema) });
  });

async function openBotFile(file: File) {
  if (file.size > LARGEST_FILE) return note('This file is too big for a Bot file');
  await openBotText(await file.text());
}

export function takeBotFile(files: File[]) {
  const file = files.find(isBotFile);
  if (file) void openBotFile(file);
  return !!file;
}

export async function pickBotFile() {
  const [file] = await pickFiles({ accept: '.brokbot' });
  if (file) await openBotFile(file);
}
