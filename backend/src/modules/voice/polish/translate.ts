import * as Config from '../../../config/config.ts';
import type { Foreign, Translated } from '../types.ts';
import { ask, tag } from './ask.ts';
import { TRANSLATE } from './prompts.ts';

const MOST_MESSAGES = 12;
const MESSAGE_LENGTH = 1500;
const TRANSLATE_MS = 15_000;

function readAnswer(answer: string | null): Translated {
  try {
    const { language, items } = JSON.parse(
      String(answer || '')
        .replace(/^[^{]*/, '')
        .replace(/[^}]*$/, ''),
    );
    return { language: language || '', items: Array.isArray(items) ? items : [] };
  } catch {
    return { items: [] };
  }
}

export async function translate({ items }: { items?: Foreign[] }): Promise<Translated> {
  const messages = (Array.isArray(items) ? items : [])
    .slice(0, MOST_MESSAGES)
    .map(({ id, text }) => ({ id: String(id), text: String(text || '').slice(0, MESSAGE_LENGTH) }));
  if (!messages.length || !Config.apiReady()) return { items: [] };
  return readAnswer(await ask(TRANSLATE, tag('messages', JSON.stringify(messages)), TRANSLATE_MS));
}
