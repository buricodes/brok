import { postToBrok } from '../brok/index.ts';
import { writeLog } from '../lib/log.ts';
import { keyHelper } from '../native/index.ts';
import { prefs } from '../prefs/index.ts';
import { translation } from '../translate/state.ts';
import { dictationContext } from './context.ts';
import { dictationLanguage } from './language.ts';
import { copySelection, pasteText } from './typing.ts';

const POLISH_MS = 4000;
const POLISH_AND_TRANSLATE_MS = 9000;
const COMMAND_MS = 20_000;

async function askForText(route: string, question: object, timeoutMs: number): Promise<string | null> {
  const started = Date.now();
  const took = () => `ms=${Date.now() - started}`;
  try {
    const { text } = await (await postToBrok(route, question, timeoutMs)).json();
    writeLog(`${route} app=${dictationContext().app} ${took()} ${text ? 'ok' : 'none'}`);
    return text || null;
  } catch {
    writeLog(`${route} failed ${took()}`);
    return null;
  }
}

export function polish(text: unknown) {
  if (!text) return null;
  const { app, title, before } = dictationContext();
  const { isOn, language } = translation;
  return askForText(
    '/brok/polish',
    {
      text,
      app,
      title,
      before,
      styles: prefs.styles,
      ai: prefs.polish,
      translateTo: isOn ? language || 'Chinese' : undefined,
    },
    isOn || dictationLanguage() ? POLISH_AND_TRANSLATE_MS : POLISH_MS,
  );
}

export async function runCommand(instruction: unknown) {
  if (!instruction || !keyHelper) return null;
  const selected = dictationContext().selected || (await copySelection());
  const { app, title, before } = dictationContext();
  const text = await askForText('/brok/command', { instruction, selected, app, title, before }, COMMAND_MS);
  if (text) pasteText(text);
  return text;
}
