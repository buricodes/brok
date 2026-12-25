import { wait } from '@/lib/wait.ts';
import { mac } from '../bridge.ts';
import { notch } from '../state/NotchStore.ts';
import { enter, rest, showPolished } from '../state/phase.ts';
import { cleanDictation } from '../talk/words.ts';
import { dictationPlace, startWaitingDictation } from './dictation.ts';
import { askedForLanguage, showLanguage } from './language.ts';
import { liveTyping } from './liveTyping.ts';
import { forgetEarlyPolish, polishNow } from './polishing.ts';

const DONE_MS = 700;
const FAILED_MS = 1600;
const MOVED_MS = 2600;
const MOVED = 'You moved to another spot, so Brok copied it. Press ⌘V to paste';
const NO_SPACES = /[\u3040-\u30ff\u3400-\u9fff\u0e00-\u0e7f][^\p{L}\p{N}]*$/u;

async function showDone(ms: number) {
  await wait(ms);
  notch.change({ isFinished: false });
  rest();
}

async function put(from: string, to: string, isLive: boolean) {
  if (isLive) return mac().replaceTyped(from, to, dictationPlace().target);
  mac().insertText(to);
  return true;
}

async function finishDictation(said: string) {
  const { lead } = dictationPlace();
  const { typed, isUsed } = liveTyping.finish();
  const raw = isUsed ? typed.slice(lead.length) : cleanDictation(said).trim();
  if (!raw.trim()) return rest();
  const words = cleanDictation(said).trim() || raw;
  const language = await askedForLanguage(words);
  if (language) {
    forgetEarlyPolish();
    if (isUsed) await put(typed, '', true);
    return showLanguage(language);
  }
  enter('thinking', 'Polishing', { isPolishing: true });
  const polished = (await polishNow(words))?.trim() ?? '';
  notch.change({ isPolishing: false });
  const ending = NO_SPACES.test(polished) ? '' : ' ';
  const hasLanded = await put(typed, `${lead}${polished || raw}${ending}`, isUsed);
  if (!hasLanded) {
    enter('thinking', MOVED, { heard: null });
    return showDone(MOVED_MS);
  }
  if (!polished || polished === raw.trim()) return rest();
  notch.change({ isFinished: true });
  showPolished(polished, raw);
  await showDone(DONE_MS);
}

async function finishCommand(said: string) {
  if (!said) return rest();
  enter('thinking', 'Working on it', { isPolishing: true });
  const isDone = !!(await mac()
    .command(said)
    .catch(() => null));
  const status = isDone ? 'Done' : 'Could not do that';
  enter('thinking', status, { heard: null, isPolishing: false, isFinished: isDone });
  await showDone(isDone ? DONE_MS : FAILED_MS);
}

export async function finishTyping(said: string, isCommand: boolean) {
  notch.change({ isTyping: true });
  await (isCommand ? finishCommand(said) : finishDictation(said)).catch(rest);
  notch.change({ isTyping: false });
  startWaitingDictation();
}
