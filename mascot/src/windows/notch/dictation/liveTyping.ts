import { mac } from '../bridge.ts';

const TYPE_AFTER_MS = 30;

let typed = '';
let goal: string | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
let isUsed = false;

function flush() {
  clearTimeout(timer);
  timer = undefined;
  const wanted = goal;
  goal = null;
  if (wanted === null || wanted === typed) return;
  let same = 0;
  while (same < Math.min(typed.length, wanted.length) && typed[same] === wanted[same]) same++;
  mac().liveType(typed.length - same, wanted.slice(same));
  typed = wanted;
}

function startAgain() {
  clearTimeout(timer);
  timer = undefined;
  typed = '';
  goal = null;
  isUsed = false;
}

export const liveTyping = {
  startAgain,
  show(text: string) {
    isUsed = true;
    goal = text;
    timer ??= setTimeout(flush, TYPE_AFTER_MS);
  },
  finish() {
    flush();
    const result = { typed, isUsed };
    startAgain();
    return result;
  },
};
