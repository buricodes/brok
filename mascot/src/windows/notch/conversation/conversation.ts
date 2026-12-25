import { wait } from '@/lib/wait.ts';
import { enter } from '../state/phase.ts';
import { notch } from '../state/NotchStore.ts';
import { listening } from '../listening/listening.ts';
import { stopSound } from '../voice/player.ts';
import { talk } from './talk.ts';

export const CLICK_TO_TALK = 'Click to talk';
const LONGEST_WAIT_MS = 45_000;
const HUSH_LOOKS = 30;
const HUSH_LOOK_MS = 10;

let replyTimer: ReturnType<typeof setTimeout> | undefined;

export function dropSpeech() {
  for (const { speech } of talk.queue.splice(0)) speech.abort();
}

export function waitForReply() {
  talk.awaitsReply = true;
  talk.hasReply = false;
  clearTimeout(replyTimer);
  replyTimer = setTimeout(() => talk.awaitsReply && leaveConversation(), LONGEST_WAIT_MS);
}
function stopWaiting() {
  talk.awaitsReply = false;
  talk.hasReply = false;
  clearTimeout(replyTimer);
}

export function leaveConversation() {
  stopWaiting();
  talk.isFollowUp = false;
  notch.change({ isConversation: false });
}
export function cutConversation() {
  leaveConversation();
  talk.isMuted = true;
  dropSpeech();
  stopSound();
  if (notch.state.phase === 'listening') {
    talk.discardsNext = true;
    void listening.stop();
  } else if (!talk.isSpeaking) enter('idle', CLICK_TO_TALK);
}

export function listenAgain() {
  const { news, isConversation, isRecording, phase } = notch.state;
  const isBrokBusy = news.working.some(({ id }) => id === news.main);
  const isOver = talk.awaitsReply && talk.hasReply && !talk.isReplyArriving && !talk.queue.length;
  if (news.mac || isBrokBusy || !isConversation || !isOver) return;
  if (talk.isSpeaking || isRecording || phase === 'listening') return;
  stopWaiting();
  talk.isFollowUp = true;
  void listening.start();
}

export const isTalkingAloud = () => talk.isSpeaking || notch.state.phase === 'speaking';

export async function hush() {
  talk.isMuted = true;
  dropSpeech();
  stopSound();
  for (let look = 0; look < HUSH_LOOKS && isTalkingAloud(); look++) await wait(HUSH_LOOK_MS);
}
export async function cutInThen(start: () => void) {
  const { releases } = listening;
  if (notch.state.isConversation && talk.isSpeaking) leaveConversation();
  if (isTalkingAloud()) await hush();
  if (releases === listening.releases) start();
}
