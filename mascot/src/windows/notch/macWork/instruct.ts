import { hush, isTalkingAloud } from '../conversation/conversation.ts';
import { talk } from '../conversation/talk.ts';
import { listening } from '../listening/listening.ts';
import { notch } from '../state/NotchStore.ts';
import { playCue } from '../voice/cues.ts';

const WAITS_FOR_WORDS_MS = 10_000;

let waiting: ReturnType<typeof setTimeout> | undefined;

export function stopInstructing() {
  clearTimeout(waiting);
  if (notch.state.isInstructing) notch.change({ isInstructing: false });
}

export const hasNothingToSay = () => notch.state.isInstructing && !notch.state.heard?.words.length;

export async function instruct() {
  const { phase, heard } = notch.state;
  if (phase === 'listening' && heard?.words.length) return listening.stop();
  notch.change({ isConversation: true, isInstructing: true });
  clearTimeout(waiting);
  waiting = setTimeout(stopInstructing, WAITS_FOR_WORDS_MS);
  if (isTalkingAloud()) await hush();
  playCue('listen');
  if (notch.state.phase === 'listening' || listening.isBusy) return;
  talk.isFollowUp = true;
  await listening.start();
}
