import type { CallTab } from './callTab.ts';
import { CONTROLS, FIELDS } from './callWords.ts';
import type { ChatLine } from './types.ts';

const MOST_KEPT = 400;
const same = (text: string) => text.replace(/\s+/g, ' ').trim();

export function openChat(tab: CallTab) {
  const seen = new Set<string>();
  const own = new Set<string>();
  const isMine = (text: string) => [...own].some(said => same(text).includes(said));

  async function send(text: string) {
    if (!(await tab.fill(FIELDS.write, text))) {
      await tab.press(CONTROLS.chat);
      await new Promise(resolve => setTimeout(resolve, 700));
      if (!(await tab.fill(FIELDS.write, text))) return false;
    }
    own.add(same(text));
    await tab.enter();
    return true;
  }

  async function news(): Promise<ChatLine[]> {
    const lines = await tab.chat();
    const fresh = lines.filter(({ id }) => !seen.has(id));
    for (const { id } of fresh) seen.add(id);
    if (seen.size > MOST_KEPT) for (const id of [...seen].slice(0, seen.size - MOST_KEPT)) seen.delete(id);
    return fresh.filter(({ text }) => text && !isMine(text));
  }

  return { send, news };
}

export type Chat = ReturnType<typeof openChat>;
