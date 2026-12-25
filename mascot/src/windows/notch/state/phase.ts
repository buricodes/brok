import { warmVoice } from '@/lib/sound/speech.ts';
import { mac } from '../bridge.ts';
import { plainText, wordsOf } from '../talk/words.ts';
import { showLoudness } from '../voice/loudness.ts';
import { notch } from './NotchStore.ts';
import type { NotchState, Phase } from './types.ts';

type Change = Partial<Omit<NotchState, 'view' | 'time'>>;

export function enter(phase: Phase, status = '', more: Change = {}) {
  const before = notch.state;
  const isNew = before.phase !== phase;
  const isListening = phase === 'listening';
  if (isNew && (isListening || phase === 'thinking') && !before.isDictating) warmVoice();
  if (isListening !== (before.phase === 'listening')) mac().setPointing(isListening && !before.isDictating);
  if (!isListening && phase !== 'speaking') showLoudness(0);
  const { turn } = before.spoken;
  notch.change({
    phase,
    status,
    thinkingSince: isNew && phase === 'thinking' ? Date.now() : before.thinkingSince,
    heard: phase === 'thinking' ? before.heard : null,
    ...(phase === 'speaking' && { spoken: { turn: turn + 1, words: wordsOf(status), at: -1 } }),
    ...more,
  });
}
export const rest = () => enter('idle');

export function showHeard(text: string, partial = '') {
  const words = wordsOf(text);
  notch.change({ heard: { words, softFrom: words.length - wordsOf(partial).length, kept: null } });
}
export function showPolished(text: string, raw: string) {
  const words = wordsOf(text);
  const kept = new Set(wordsOf(plainText(raw)));
  notch.change({ heard: { words, softFrom: words.length, kept } });
}
