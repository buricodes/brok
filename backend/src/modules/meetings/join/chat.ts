import type { CallTab } from './callTab.ts';
import { CONTROLS, FIELDS } from './callWords.ts';
import type { ChatLine } from './types.ts';

const MOST_KEPT = 400;
const OPENS_MS = 700;
const LANDS_MS = 500;
const same = (text: string) => text.replace(/\s+/g, ' ').trim();
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export function openChat(tab: CallTab, ownName: string) {
  const seen = new Set<string>();
  const own: string[] = [];

  function isMine({ from, text }: ChatLine) {
    const words = same(text);
    const place = own.findIndex(said => (from ? words === said : words.includes(said)));
    if (place >= 0) own.splice(place, 1);
    return place >= 0 || from === 'You' || from === ownName;
  }

  async function press(text: string) {
    await tab.enter();
    await pause(LANDS_MS);
    if (!(await tab.stillHolds(FIELDS.write, text).catch(() => false))) return true;
    await tab.press(CONTROLS.send);
    await pause(LANDS_MS);
    return !(await tab.stillHolds(FIELDS.write, text).catch(() => false));
  }

  async function send(text: string) {
    if (!(await tab.fill(FIELDS.write, text))) {
      await tab.press(CONTROLS.chat);
      await pause(OPENS_MS);
      if (!(await tab.fill(FIELDS.write, text))) return false;
    }
    own.push(same(text));
    if (await press(text)) return true;
    own.pop();
    return false;
  }

  async function news(): Promise<ChatLine[]> {
    const lines = await tab.chat();
    const fresh = lines.filter(({ id }) => !seen.has(id));
    for (const { id } of fresh) seen.add(id);
    if (seen.size > MOST_KEPT) for (const id of [...seen].slice(0, seen.size - MOST_KEPT)) seen.delete(id);
    return fresh.filter(line => line.text && !isMine(line));
  }

  return { send, news };
}

export type Chat = ReturnType<typeof openChat>;
