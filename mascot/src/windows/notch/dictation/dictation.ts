import { relaxWords } from '@/lib/sound/heardWords.ts';
import type { DictationStart } from '../bridge.ts';
import { listening } from '../listening/listening.ts';
import { notch } from '../state/NotchStore.ts';
import { cleanDictation } from '../talk/words.ts';
import { liveTyping } from './liveTyping.ts';
import { forgetEarlyPolish, polishEarly } from './polishing.ts';

const USUAL = { lead: '', relaxed: false, target: 0 };

let place = USUAL;
let next: DictationStart | null = null;

export const dictationPlace = () => place;
const relaxed = (text: string) => (place.relaxed ? relaxWords(text) : text);

export function startDictation(start: DictationStart) {
  if (notch.state.isRecording) return;
  if (notch.state.isTyping) {
    next = start;
    return;
  }
  place = { ...USUAL, ...start };
  notch.change({ isDictating: true, isCommand: false, isHeld: true });
  void listening.start();
}
export function startCommand() {
  if (listening.isBusy) return;
  place = USUAL;
  notch.change({ isDictating: true, isCommand: true, isHeld: true });
  void listening.start();
}
export function endDictation() {
  next = null;
  listening.endHold();
}
export function startWaitingDictation() {
  const waiting = next;
  next = null;
  if (waiting) startDictation({ ...waiting, lead: '' });
}

export function prepareTyping() {
  liveTyping.startAgain();
  forgetEarlyPolish();
}
export function typeHeard(all: string, partial: string) {
  const { isDictating, isCommand } = notch.state;
  if (!isDictating || isCommand) return all;
  liveTyping.show(place.lead + relaxed(cleanDictation(all)));
  if (partial) polishEarly(all);
  return relaxed(all);
}
