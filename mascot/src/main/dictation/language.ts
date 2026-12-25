import { ipcMain } from 'electron';
import { postToBrok } from '../brok/index.ts';
import { messageOf, writeLog } from '../lib/log.ts';
import { trayChanged } from '../lib/trayChanges.ts';

const USUAL = 'English';
const OFFERED = ['Chinese', 'Spanish', 'French', 'German', 'Hindi', 'Japanese', 'Korean'];

let language = '';

export const dictationLanguage = () => language;

export const languageChoices = () =>
  [...new Set([USUAL, ...OFFERED, ...(language ? [language] : [])])].map(name => ({
    name,
    isChosen: name === (language || USUAL),
  }));

export async function pickLanguage(name: string) {
  try {
    const response = await postToBrok('/brok/dictation-language', { pick: name }, 3000);
    language = (await response.json()).language || '';
  } catch (error) {
    writeLog(`dictation language: ${messageOf(error)}`);
  }
  trayChanged();
}

export function listenForLanguage() {
  ipcMain.on('dictation-language', (_event, name) => {
    language = String(name || '');
    trayChanged();
  });
}
