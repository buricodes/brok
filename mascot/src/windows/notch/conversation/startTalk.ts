import { instruct } from '../macWork/instruct.ts';
import { listening } from '../listening/listening.ts';
import { notch } from '../state/NotchStore.ts';
import { playCue } from '../voice/cues.ts';
import { cutConversation, hush, isTalkingAloud } from './conversation.ts';
import { stopReadingAloud } from './readAloud.ts';
import { talk } from './talk.ts';

const AFTER_CUE_MS = 120;

export function startTalk() {
  if (talk.isReadingAloud) return stopReadingAloud();
  notch.change({ isHeld: false });
  const { isConversation, isDictating, isTyping, news, phase } = notch.state;
  if (news.mac && !news.mac.stopped && !isDictating && !isTyping) return void instruct();
  if (isConversation) return cutConversation();
  if (isTalkingAloud()) return void hush();
  if (phase === 'listening') return void listening.stop();
  if (listening.isBusy) return;
  notch.change({ isConversation: true });
  talk.isFollowUp = false;
  playCue('listen');
  setTimeout(() => {
    if (notch.state.isConversation) void listening.start();
  }, AFTER_CUE_MS);
}
