import { mac } from '../bridge.ts';
import { cleanDictation, plainText, wordsOf } from '../talk/words.ts';

const PAUSE_MS = 350;
const SHORT = 3;

let early: { words: string; polished: Promise<string | null> } | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

const polish = (text: string) =>
  mac()
    .polish(text)
    .catch(() => null);

export function forgetEarlyPolish() {
  clearTimeout(timer);
  early = null;
}
export function polishEarly(text: string) {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const clean = cleanDictation(text).trim();
    const words = plainText(clean);
    if (wordsOf(clean).length <= SHORT || early?.words === words) return;
    early = { words, polished: polish(clean) };
  }, PAUSE_MS);
}
export function polishNow(text: string) {
  const ready = early;
  forgetEarlyPolish();
  return ready?.words === plainText(text) ? ready.polished : polish(text);
}
