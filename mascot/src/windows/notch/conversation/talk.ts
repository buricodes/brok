import type { PendingItem } from '@shared/notch.ts';
import type { Speech } from '@/lib/sound/speech.ts';

export interface SpokenPart {
  words: string;
  speech: Speech;
}

export const talk = {
  isFollowUp: false,
  discardsNext: false,
  awaitsReply: false,
  hasReply: false,
  isReplyArriving: false,
  isMuted: false,
  isSpeaking: false,
  isReadingAloud: false,
  resumesUntil: 0,
  answersFor: null as PendingItem | null,
  queue: [] as SpokenPart[],
};
