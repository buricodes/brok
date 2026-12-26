import { z } from 'zod';
import { prepareSpeech } from '@/lib/sound/speech.ts';
import { listening } from '../listening/listening.ts';
import { enter, rest } from '../state/phase.ts';
import { notch } from '../state/NotchStore.ts';
import { ask } from '../state/post.ts';
import { forSpeech, lastSentenceEnd } from '../talk/words.ts';
import { stopCutInWatch, watchForCutIn } from '../voice/bargeIn.ts';
import { speakFirst } from '../voice/lane.ts';
import { play, stopSound } from '../voice/player.ts';
import { CLICK_TO_TALK, dropSpeech, listenAgain, resumeConversation } from './conversation.ts';
import { talk } from './talk.ts';
import { noteSaid, sendWhenOver } from './talkRecord.ts';

const ROWS = 12;
const LONGEST_REPLY = 8000;
const LONGEST_THINKING_MS = 90_000;
const POLL_MS = { busy: 300, usual: 1200 };
const MOST_KEPT = 60;

const answerSchema = z.object({ entries: z.array(z.object({ body: z.string() })).nullish() });
const rowSchema = z.object({
  id: z.string().default(''),
  seq: z.number().default(0),
  kind: z.string().default(''),
  role: z.string().nullish(),
  content: z.string().nullish(),
  isStreaming: z.boolean().nullish(),
  lookup: z.boolean().nullish(),
});
type Row = z.infer<typeof rowSchema>;

const spokenTo = new Map<string, number>();
let lastSeen = 0;
let isWaitingToSpeak = false;

const textIn = (body: string) =>
  new TextDecoder().decode(Uint8Array.from(atob(body), letter => letter.charCodeAt(0)));

function readRow(body: string) {
  try {
    return rowSchema.safeParse(JSON.parse(textIn(body))).data ?? [];
  } catch {
    return [];
  }
}

function speakReply(text: string) {
  const words = forSpeech(text);
  if (!words) return;
  talk.queue.push({ words, speech: prepareSpeech(forSpeech(text, LONGEST_REPLY), { isTalk: true }) });
  listening.giveWay();
  if (!talk.isSpeaking && !notch.state.isRecording) speakQueue();
}
function speakQueue() {
  if (talk.isSpeaking || isWaitingToSpeak) return;
  isWaitingToSpeak = true;
  void speakFirst(() => {
    isWaitingToSpeak = false;
    return speakAll();
  });
}

async function speakAll() {
  if (talk.isSpeaking || !talk.queue.length) return;
  let isCutIn = false;
  talk.isSpeaking = true;
  void watchForCutIn(() => {
    isCutIn = true;
    stopSound();
  });
  const wasCutIn = () => isCutIn;
  while (talk.queue.length && !wasCutIn()) {
    const [part] = talk.queue.splice(0, 1);
    if (!part) break;
    const { words, speech } = part;
    enter('speaking', words);
    noteSaid('brok', words);
    await play(speech);
  }
  talk.isSpeaking = false;
  stopCutInWatch();
  if (wasCutIn()) return listenToCutIn();
  enter('idle', CLICK_TO_TALK);
  resumeConversation();
  listenAgain();
}
async function listenToCutIn() {
  Object.assign(talk, { isMuted: true, awaitsReply: false, hasReply: false, isFollowUp: false });
  dropSpeech();
  notch.change({ isConversation: true, isHeld: false });
  await listening.start();
}

function takeReply({ id, content, isStreaming }: Row) {
  const text = content ?? '';
  const done = spokenTo.get(id) ?? 0;
  const end = isStreaming && !talk.isMuted ? lastSentenceEnd(text, done) : text.length;
  spokenTo.set(id, Math.max(done, end));
  if (talk.isMuted || end <= done || !text.slice(done, end).trim()) return;
  speakReply(text.slice(done, end));
  if (talk.awaitsReply) talk.hasReply = true;
}

function stopThinkingFor(news: Row[]) {
  const { phase, isDictating, isPolishing, isRecording, thinkingSince } = notch.state;
  if (phase !== 'thinking' || isDictating || isPolishing || isRecording || talk.isSpeaking) return;
  const isAtWork = news.some(({ kind }) => kind === 'tool-call' || kind === 'notice');
  if (isAtWork || Date.now() - thinkingSince > LONGEST_THINKING_MS) rest();
}

function forgetOld() {
  if (spokenTo.size <= MOST_KEPT) return;
  for (const id of [...spokenTo.keys()].slice(0, MOST_KEPT / 2)) spokenTo.delete(id);
}

async function look() {
  const { main } = notch.state.news;
  const request = { agentId: main ?? '', limit: ROWS };
  const { entries } = await ask('/rpc/BotService/ListTranscriptEntries', request, answerSchema);
  const rows = (entries ?? []).flatMap(({ body }) => readRow(body)).sort((a, b) => a.seq - b.seq);
  const newest = rows.at(-1)?.seq ?? 0;
  lastSeen ||= newest;
  const news = rows.filter(({ seq }) => seq > lastSeen);
  stopThinkingFor(news);
  const replies = news.filter(
    ({ kind, role, lookup }) => kind === 'message' && role === 'assistant' && !lookup,
  );
  replies.forEach(takeReply);
  talk.isReplyArriving = replies.some(({ isStreaming }) => isStreaming);
  if (!talk.isReplyArriving) talk.isMuted = false;
  if (!notch.state.isRecording && talk.queue.length) speakQueue();
  const open = news.find(({ isStreaming }) => isStreaming);
  lastSeen = Math.max(lastSeen, open ? open.seq - 1 : newest);
  forgetOld();
  listenAgain();
  sendWhenOver();
}

export async function watchReplies() {
  await look().catch(() => undefined);
  const { isConversation, phase } = notch.state;
  const isBusy = isConversation || talk.isSpeaking || phase === 'thinking';
  setTimeout(() => void watchReplies(), isBusy ? POLL_MS.busy : POLL_MS.usual);
}
