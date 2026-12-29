import type { NotchNews } from '@shared/notch.ts';
import { wait } from '@/lib/wait.ts';
import { enter } from '../state/phase.ts';
import { notch } from '../state/NotchStore.ts';
import { listening } from '../listening/listening.ts';
import { stopSound } from '../voice/player.ts';
import { awaitsMore } from '../talk/jobs.ts';
import { talk } from './talk.ts';

export const CLICK_TO_TALK = 'Click to talk';
const LONGEST_WAIT_MS = 45_000;
const RESUMES_MS = 300_000;
const SETTLES_MS = 1500;
const HUSH_LOOKS = 30;
const HUSH_LOOK_MS = 10;

let replyTimer: ReturnType<typeof setTimeout> | undefined;

export function dropSpeech() {
  for (const { speech } of talk.queue.splice(0)) speech.abort();
}

export const isStillComing = () => !!notch.state.news.mac || (talk.awaitsReply && !talk.hasReply);

export function waitForReply() {
  talk.awaitsReply = true;
  talk.hasReply = false;
  clearTimeout(replyTimer);
  replyTimer = setTimeout(giveUpWaiting, LONGEST_WAIT_MS);
}
function giveUpWaiting() {
  if (!talk.awaitsReply) return;
  if (notch.state.news.mac) replyTimer = setTimeout(giveUpWaiting, LONGEST_WAIT_MS);
  else restConversation();
}
function stopWaiting() {
  talk.awaitsReply = false;
  talk.hasReply = false;
  clearTimeout(replyTimer);
}

export function leaveConversation() {
  stopWaiting();
  Object.assign(talk, { isFollowUp: false, resumesUntil: 0 });
  notch.change({ isConversation: false });
}
export function restConversation() {
  leaveConversation();
  if (talk.queue.length || awaitsMore(notch.state.news)) talk.resumesUntil = Date.now() + RESUMES_MS;
}
export function resumeConversation() {
  if (Date.now() < talk.resumesUntil) notch.change({ isConversation: true });
  talk.resumesUntil = 0;
  if (notch.state.isConversation) Object.assign(talk, { awaitsReply: true, hasReply: true });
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

const isMacFree = (job: NotchNews['mac']) =>
  !!job && !talk.isReplyArriving && !talk.queue.length && Date.now() - job.startedAt > SETTLES_MS;

export function listenAgain() {
  const { news, isConversation, isRecording, phase } = notch.state;
  const isOver = talk.awaitsReply && talk.hasReply && !talk.isReplyArriving && !talk.queue.length;
  if (!isConversation || !(isOver || isMacFree(news.mac))) return;
  if (talk.isSpeaking || isRecording || phase === 'listening' || phase === 'speaking') return;
  if (!news.mac) stopWaiting();
  talk.isFollowUp = true;
  void listening.start();
}

export const isTalkingAloud = () => talk.isSpeaking || notch.state.phase === 'speaking';

export async function hush() {
  Object.assign(talk, { isMuted: true, resumesUntil: 0 });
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
